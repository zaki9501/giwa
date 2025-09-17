const { createPublicClient, http, createWalletClient } = require('viem');
const { privateKeyToAccount } = require('viem/accounts');
const { publicActionsL1, publicActionsL2, walletActionsL1, walletActionsL2 } = require('viem/op-stack');
const { sepolia } = require('viem/chains');

// GIWA Sepolia chain configuration
const giwaSepolia = {
    id: 91342,
    name: 'Giwa Sepolia',
    nativeCurrency: { name: 'Sepolia Ether', symbol: 'ETH', decimals: 18 },
    rpcUrls: {
        default: {
            http: ['https://sepolia-rpc.giwa.io'],
        },
    },
    contracts: {
        multicall3: {
            address: '0xcA11bde05977b3631167028862bE2a173976CA11',
        },
        l2OutputOracle: {
            [sepolia.id]: {
                address: '0x0000000000000000000000000000000000000000',
            },
        },
        disputeGameFactory: {
            [sepolia.id]: {
                address: '0x37347caB2afaa49B776372279143D71ad1f354F6',
            },
        },
        portal: {
            [sepolia.id]: {
                address: '0x956962C34687A954e611A83619ABaA37Ce6bC78A',
            },
        },
        l1StandardBridge: {
            [sepolia.id]: {
                address: '0x77b2ffc0F57598cAe1DB76cb398059cF5d10A7E7',
            },
        },
    },
    testnet: true,
};

class BridgeService {
    constructor() {
        this.privateKey = process.env.PRIVATE_KEY;
        this.account = this.privateKey ? privateKeyToAccount(this.privateKey) : null;

        // L1 Client (Ethereum Sepolia)
        this.l1Client = createPublicClient({
            chain: sepolia,
            transport: http(),
        }).extend(publicActionsL1());

        // L2 Client (GIWA Sepolia)
        this.l2Client = createPublicClient({
            chain: giwaSepolia,
            transport: http(),
        }).extend(publicActionsL2());

        // Wallet clients (if private key is provided)
        if (this.account) {
            this.l1Wallet = createWalletClient({
                account: this.account,
                chain: sepolia,
                transport: http(),
            }).extend(walletActionsL1());

            this.l2Wallet = createWalletClient({
                account: this.account,
                chain: giwaSepolia,
                transport: http(),
            }).extend(walletActionsL2());
        }
    }

    async getBalance(address, chain = 'l1') {
        try {
            if (chain === 'l2') {
                // Use GIWA explorer API for L2 balance
                return await this.getL2BalanceFromAPI(address);
            } else {
                // Use standard RPC for L1 balance
                const client = this.l1Client;
                const balance = await client.getBalance({ address });
                return (Number(balance) / Math.pow(10, 18)).toFixed(6);
            }
        } catch (error) {
            console.error('Error getting balance:', error);
            throw new Error('Failed to get balance');
        }
    }

    async getL2BalanceFromAPI(address) {
        try {
            const response = await fetch(`https://sepolia-explorer.giwa.io/api/v2/addresses/${address}/coin-balance-history?items_count=1`);
            
            if (!response.ok) {
                throw new Error('Failed to fetch L2 balance from API');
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
            console.error('Error fetching L2 balance from API:', error);
            throw new Error('Failed to get L2 balance');
        }
    }

    async initiateDeposit(amount, from, to) {
        try {
            if (!this.account) {
                throw new Error('Private key not configured');
            }

            const amountWei = BigInt(Math.floor(parseFloat(amount) * Math.pow(10, 18)));

            // Build deposit transaction
            const depositArgs = await this.l2Client.buildDepositTransaction({
                mint: amountWei,
                to: to || from,
            });

            // Send deposit transaction
            const txHash = await this.l1Wallet.depositTransaction(depositArgs);

            // Wait for confirmation
            const receipt = await this.l1Client.waitForTransactionReceipt({ hash: txHash });

            return {
                success: true,
                l1Hash: txHash,
                l2Hash: this.calculateL2Hash(receipt),
                receipt: receipt
            };
        } catch (error) {
            console.error('Deposit error:', error);
            throw new Error('Deposit failed: ' + error.message);
        }
    }

    async initiateWithdrawal(amount, from, to) {
        try {
            if (!this.account) {
                throw new Error('Private key not configured');
            }

            const amountWei = BigInt(Math.floor(parseFloat(amount) * Math.pow(10, 18)));

            // Build withdrawal transaction
            const withdrawalArgs = await this.l1Client.buildInitiateWithdrawal({
                to: to || from,
                value: amountWei,
            });

            // Send withdrawal transaction
            const txHash = await this.l2Wallet.initiateWithdrawal(withdrawalArgs);

            return {
                success: true,
                l2Hash: txHash,
                message: 'Withdrawal initiated. This process can take up to 7 days to complete.'
            };
        } catch (error) {
            console.error('Withdrawal error:', error);
            throw new Error('Withdrawal failed: ' + error.message);
        }
    }

    async getTransaction(hash, chain = 'l1') {
        try {
            const client = chain === 'l2' ? this.l2Client : this.l1Client;
            const transaction = await client.getTransaction({ hash });
            const receipt = await client.getTransactionReceipt({ hash });

            return {
                transaction,
                receipt,
                status: receipt ? (receipt.status === 'success' ? 'confirmed' : 'failed') : 'pending'
            };
        } catch (error) {
            console.error('Error getting transaction:', error);
            throw new Error('Failed to get transaction');
        }
    }

    async getTransactions(address, limit = 50, offset = 0) {
        // In a real implementation, you would query a database or indexer
        // For now, return empty array
        return {
            transactions: [],
            total: 0,
            limit,
            offset
        };
    }

    calculateL2Hash(receipt) {
        // Simplified L2 hash calculation
        // In reality, this would use the proper OP Stack hash calculation
        const hash = receipt.transactionHash + receipt.blockNumber;
        return '0x' + this.simpleHash(hash).slice(0, 64);
    }

    simpleHash(str) {
        let hash = 0;
        for (let i = 0; i < str.length; i++) {
            const char = str.charCodeAt(i);
            hash = ((hash << 5) - hash) + char;
            hash = hash & hash;
        }
        return Math.abs(hash).toString(16);
    }
}

module.exports = { BridgeService };
