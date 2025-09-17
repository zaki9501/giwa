// Wallet Management
class WalletManager {
    constructor() {
        this.account = null;
        this.provider = null;
        this.chainId = null;
        this.isConnected = false;
    }

    async connect() {
        try {
            // Check if MetaMask is installed
            if (typeof window.ethereum === 'undefined') {
                throw new Error('MetaMask is not installed. Please install MetaMask to continue.');
            }

            this.provider = window.ethereum;
            
            // Request account access
            const accounts = await this.provider.request({
                method: 'eth_requestAccounts'
            });

            if (accounts.length === 0) {
                throw new Error('No accounts found. Please connect your wallet.');
            }

            this.account = accounts[0];
            this.chainId = await this.getChainId();
            this.isConnected = true;

            // Set up event listeners
            this.setupEventListeners();

            // Update UI
            this.updateUI();

            return this.account;
        } catch (error) {
            console.error('Failed to connect wallet:', error);
            throw error;
        }
    }

    async disconnect() {
        this.account = null;
        this.provider = null;
        this.chainId = null;
        this.isConnected = false;
        this.updateUI();
    }

    async getChainId() {
        if (!this.provider) return null;
        return await this.provider.request({ method: 'eth_chainId' });
    }

    async switchNetwork(chainId) {
        try {
            const chainIdHex = '0x' + chainId.toString(16);
            await this.provider.request({
                method: 'wallet_switchEthereumChain',
                params: [{ chainId: chainIdHex }],
            });
        } catch (error) {
            // If the chain doesn't exist, add it
            if (error.code === 4902) {
                if (chainId === CONFIG.L2_CHAIN_ID) {
                    await this.addGiwaSepoliaNetwork();
                } else {
                    throw new Error(`Chain ${chainId} not found and cannot be added automatically`);
                }
            } else {
                throw error;
            }
        }
    }

    async switchToSepolia() {
        try {
            await this.provider.request({
                method: 'wallet_switchEthereumChain',
                params: [{ chainId: '0xaa36a7' }], // Sepolia chain ID
            });
        } catch (error) {
            // If the chain doesn't exist, add it
            if (error.code === 4902) {
                await this.addSepoliaNetwork();
            } else {
                throw error;
            }
        }
    }

    async addSepoliaNetwork() {
        await this.provider.request({
            method: 'wallet_addEthereumChain',
            params: [{
                chainId: '0xaa36a7',
                chainName: 'Ethereum Sepolia',
                rpcUrls: ['https://sepolia.infura.io/v3/YOUR_INFURA_KEY'],
                nativeCurrency: {
                    name: 'Sepolia Ether',
                    symbol: 'ETH',
                    decimals: 18
                },
                blockExplorerUrls: ['https://sepolia.etherscan.io']
            }]
        });
    }

    async addGiwaSepoliaNetwork() {
        await this.provider.request({
            method: 'wallet_addEthereumChain',
            params: [{
                chainId: '0x164de',
                chainName: 'GIWA Sepolia',
                rpcUrls: ['https://sepolia-rpc.giwa.io'],
                nativeCurrency: {
                    name: 'Sepolia Ether',
                    symbol: 'ETH',
                    decimals: 18
                },
                blockExplorerUrls: ['https://sepolia-explorer.giwa.io']
            }]
        });
    }

    setupEventListeners() {
        if (!this.provider) return;

        // Listen for account changes
        this.provider.on('accountsChanged', (accounts) => {
            if (accounts.length === 0) {
                this.disconnect();
            } else {
                this.account = accounts[0];
                this.updateUI();
            }
        });

        // Listen for chain changes
        this.provider.on('chainChanged', (chainId) => {
            this.chainId = chainId;
            this.updateUI();
        });
    }

    updateUI() {
        const connectBtn = document.getElementById('connect-wallet');
        const walletInfo = document.getElementById('wallet-info');
        const walletAddress = document.getElementById('wallet-address');

        if (this.isConnected) {
            connectBtn.style.display = 'none';
            walletInfo.style.display = 'flex';
            walletAddress.textContent = this.formatAddress(this.account);
        } else {
            connectBtn.style.display = 'inline-flex';
            walletInfo.style.display = 'none';
        }
    }

    formatAddress(address) {
        if (!address) return '';
        return `${address.slice(0, 6)}...${address.slice(-4)}`;
    }

    async getBalance(chainId = CONFIG.L1_CHAIN_ID) {
        if (!this.account) return '0';

        try {
            // For L2 (GIWA), use the explorer API
            if (chainId === CONFIG.L2_CHAIN_ID) {
                return await this.getL2Balance();
            }

            // For L1 (Ethereum), use the standard RPC
            const balance = await this.provider.request({
                method: 'eth_getBalance',
                params: [this.account, 'latest']
            });

            // Convert from wei to ETH
            return (parseInt(balance, 16) / Math.pow(10, 18)).toFixed(6);
        } catch (error) {
            console.error('Failed to get balance:', error);
            return '0';
        }
    }

    async getL2Balance() {
        try {
            // Use GIWA explorer API to get balance
            const response = await fetch(`https://sepolia-explorer.giwa.io/api/v2/addresses/${this.account}/coin-balance-history?items_count=1`);
            
            if (!response.ok) {
                throw new Error('Failed to fetch L2 balance');
            }

            const data = await response.json();
            
            if (data.items && data.items.length > 0) {
                // Get the latest balance from the first item
                const latestBalance = data.items[0].value;
                // Convert from wei to ETH
                return (parseInt(latestBalance, 10) / Math.pow(10, 18)).toFixed(6);
            }
            
            return '0';
        } catch (error) {
            console.error('Failed to get L2 balance:', error);
            return '0';
        }
    }

    async sendTransaction(transaction) {
        if (!this.isConnected) {
            throw new Error('Wallet not connected');
        }

        try {
            const txHash = await this.provider.request({
                method: 'eth_sendTransaction',
                params: [transaction]
            });

            return txHash;
        } catch (error) {
            console.error('Transaction failed:', error);
            throw error;
        }
    }

    async waitForTransaction(txHash, timeout = CONFIG.TIMEOUTS.TRANSACTION) {
        return new Promise((resolve, reject) => {
            const startTime = Date.now();
            
            const checkTransaction = async () => {
                try {
                    const receipt = await this.provider.request({
                        method: 'eth_getTransactionReceipt',
                        params: [txHash]
                    });

                    if (receipt) {
                        resolve(receipt);
                        return;
                    }

                    if (Date.now() - startTime > timeout) {
                        reject(new Error('Transaction timeout'));
                        return;
                    }

                    setTimeout(checkTransaction, 2000);
                } catch (error) {
                    reject(error);
                }
            };

            checkTransaction();
        });
    }
}

// Create global wallet instance
window.wallet = new WalletManager();
