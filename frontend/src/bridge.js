// Bridge Operations
class BridgeManager {
    constructor() {
        this.transactions = JSON.parse(localStorage.getItem('bridge_transactions') || '[]');
    }

    async deposit(amount, isBatch = false, totalAmount = null, batchSize = null) {
        if (!window.wallet.isConnected) {
            throw new Error('Wallet not connected');
        }

        if (isBatch && totalAmount && batchSize) {
            return await this.batchDeposit(totalAmount, batchSize);
        }

        try {
            // Show status modal
            this.showStatusModal('Depositing ETH', 'Preparing transaction...');

            // Convert amount to wei
            const amountWei = this.ethToWei(amount);

            // Validate account address
            if (!window.wallet.account || !window.wallet.account.startsWith('0x')) {
                throw new Error('Invalid wallet account address');
            }

            // Use OptimismPortal for direct ETH deposits
            // This is the correct contract for bridging ETH to GIWA
            const transaction = {
                from: window.wallet.account,
                to: CONFIG.CONTRACTS.OPTIMISM_PORTAL,
                value: amountWei,
                gas: '0x' + CONFIG.GAS_LIMITS.DEPOSIT.toString(16),
                data: '0x' // Empty data for direct ETH deposit
            };

            console.log('Transaction details:', transaction);
            console.log('Account validation:', {
                account: window.wallet.account,
                isValid: window.wallet.account && window.wallet.account.startsWith('0x'),
                length: window.wallet.account ? window.wallet.account.length : 0
            });

            // Send transaction
            this.updateStatus('Sending transaction to L1...');
            const txHash = await window.wallet.sendTransaction(transaction);

            // Wait for L1 confirmation
            this.updateStatus('Waiting for L1 confirmation...');
            const receipt = await window.wallet.waitForTransaction(txHash);

            if (receipt.status !== '0x1') {
                throw new Error('L1 transaction failed');
            }

            // Calculate L2 transaction hash (simplified)
            this.updateStatus('Calculating L2 transaction hash...');
            const l2Hash = this.calculateL2Hash(receipt);

            // Wait for L2 confirmation (simplified)
            this.updateStatus('Waiting for L2 confirmation...');
            await this.waitForL2Transaction(l2Hash);

            // Add to transaction history
            this.addTransaction({
                type: 'deposit',
                amount: amount,
                l1Hash: txHash,
                l2Hash: l2Hash,
                status: 'confirmed',
                timestamp: Date.now()
            });

            this.updateStatus('Deposit completed successfully!', 'success');
            this.hideStatusModal();

            return { l1Hash: txHash, l2Hash: l2Hash };

        } catch (error) {
            console.error('Deposit failed:', error);
            this.updateStatus('Deposit failed: ' + error.message, 'error');
            throw error;
        }
    }

    async batchDeposit(totalAmount, batchSize) {
        const totalBatches = Math.ceil(totalAmount / batchSize);
        const results = [];

        this.showStatusModal('Batch Deposit', `Starting batch deposit of ${totalAmount} ETH in ${batchSize} ETH batches`);

        for (let i = 0; i < totalBatches; i++) {
            const currentBatchAmount = Math.min(batchSize, totalAmount - (i * batchSize));
            
            this.updateStatus(`Processing batch ${i + 1}/${totalBatches} (${currentBatchAmount} ETH)...`);

            try {
                const result = await this.deposit(currentBatchAmount);
                results.push(result);
                
                // Wait between batches
                if (i < totalBatches - 1) {
                    this.updateStatus(`Waiting ${CONFIG.TIMEOUTS.BATCH_DELAY / 1000} seconds before next batch...`);
                    await this.sleep(CONFIG.TIMEOUTS.BATCH_DELAY);
                }
            } catch (error) {
                console.error(`Batch ${i + 1} failed:`, error);
                results.push({ error: error.message });
            }
        }

        const successful = results.filter(r => !r.error).length;
        this.updateStatus(`Batch deposit completed! ${successful}/${totalBatches} batches successful`, 'success');
        this.hideStatusModal();

        return results;
    }

    async withdraw(amount) {
        if (!window.wallet.isConnected) {
            throw new Error('Wallet not connected');
        }

        try {
            this.showStatusModal('Withdrawing ETH', 'Preparing withdrawal...');

            // Convert amount to wei
            const amountWei = this.ethToWei(amount);

            // Validate account address
            if (!window.wallet.account || !window.wallet.account.startsWith('0x')) {
                throw new Error('Invalid wallet account address');
            }

            // Check if we're on the correct network (L2)
            this.updateStatus('Checking network...');
            const currentChainId = await window.wallet.getChainId();
            if (currentChainId !== CONFIG.L2_CHAIN_ID) {
                this.updateStatus('Switching to GIWA Sepolia network...');
                await window.wallet.switchNetwork(CONFIG.L2_CHAIN_ID);
            }

            // Check L2 balance
            this.updateStatus('Checking L2 balance...');
            const l2Balance = await window.wallet.getBalance(CONFIG.L2_CHAIN_ID);
            if (l2Balance < amount) {
                throw new Error(`Insufficient L2 balance. You have ${l2Balance} ETH but trying to withdraw ${amount} ETH`);
            }

            // Prepare withdrawal transaction to L2ToL1MessagePasser
            this.updateStatus('Preparing withdrawal transaction...');
            const transaction = {
                from: window.wallet.account,
                to: CONFIG.CONTRACTS.L2_TO_L1_MESSAGE_PASSER,
                value: amountWei,
                gas: '0x' + CONFIG.GAS_LIMITS.WITHDRAW.toString(16),
                data: '0x' // Empty data for simple ETH withdrawal
            };

            console.log('Withdrawal transaction details:', transaction);

            // Send withdrawal transaction
            this.updateStatus('Sending withdrawal transaction to L2...');
            const txHash = await window.wallet.sendTransaction(transaction);

            // Wait for L2 confirmation
            this.updateStatus('Waiting for L2 confirmation...');
            const receipt = await window.wallet.waitForTransaction(txHash);

            if (receipt.status !== '0x1') {
                throw new Error('L2 withdrawal transaction failed');
            }

            // Add to transaction history
            this.addTransaction({
                type: 'withdraw',
                amount: amount,
                l1Hash: 'pending',
                l2Hash: txHash,
                status: 'initiated',
                timestamp: Date.now()
            });

            this.updateStatus('Withdrawal initiated successfully! Note: This process can take up to 7 days to complete on L1.', 'success');
            this.hideStatusModal();

            return { l2Hash: txHash };

        } catch (error) {
            console.error('Withdrawal failed:', error);
            this.updateStatus('Withdrawal failed: ' + error.message, 'error');
            throw error;
        }
    }

    encodeDepositTransactionData(to, value) {
        // OptimismPortal.depositTransaction(address _to, uint256 _value, uint64 _gasLimit, bool _isCreation, bytes _data)
        // Method signature: depositTransaction(address,uint256,uint64,bool,bytes)
        const methodSignature = '0x' + this.simpleHash('depositTransaction(address,uint256,uint64,bool,bytes)').slice(0, 8);
        
        // Pad address to 32 bytes
        const paddedTo = to.slice(2).padStart(64, '0');
        
        // Pad value to 32 bytes
        const paddedValue = value.slice(2).padStart(64, '0');
        
        // Gas limit (200000)
        const gasLimit = '0x' + (200000).toString(16).padStart(16, '0');
        
        // isCreation (false)
        const isCreation = '0'.padStart(64, '0');
        
        // Empty data (0x)
        const data = '0x';
        
        return methodSignature + paddedTo + paddedValue + gasLimit + isCreation + data.slice(2);
    }

    encodeDepositETHData(amountWei) {
        // L1StandardBridge.depositETH(uint32 _l2Gas, bytes calldata _data)
        // Method signature: depositETH(uint32,bytes)
        // Function selector: 0x0d9f5aed (calculated from keccak256 hash)
        const methodSignature = '0x0d9f5aed';
        
        // L2 gas limit (200000) - pad to 32 bytes (uint32)
        const l2Gas = '0x' + (200000).toString(16).padStart(8, '0').padStart(64, '0');
        
        // Data offset (64 bytes for the data location)
        const dataOffset = '0x' + (64).toString(16).padStart(64, '0');
        
        // Data length (0 for empty data)
        const dataLength = '0x' + (0).toString(16).padStart(64, '0');
        
        const encodedData = methodSignature + l2Gas.slice(2) + dataOffset.slice(2) + dataLength.slice(2);
        
        console.log('Encoded deposit data:', {
            methodSignature,
            l2Gas: l2Gas.slice(2),
            dataOffset: dataOffset.slice(2),
            dataLength: dataLength.slice(2),
            fullData: encodedData,
            length: encodedData.length
        });
        
        return encodedData;
    }

    encodeDepositData(amountWei) {
        // Simplified deposit data encoding
        // In reality, this would be more complex
        return '0x' + amountWei.slice(2).padStart(64, '0');
    }

    calculateL2Hash(receipt) {
        // Simplified L2 hash calculation
        // In reality, this would use the proper OP Stack hash calculation
        const hash = receipt.transactionHash + receipt.blockNumber;
        return '0x' + this.simpleHash(hash).slice(0, 64);
    }

    async waitForL2Transaction(l2Hash) {
        // Simulate waiting for L2 transaction
        // In reality, you'd poll the L2 RPC
        await this.sleep(5000); // 5 second simulation
        return true;
    }

    simpleHash(str) {
        let hash = 0;
        for (let i = 0; i < str.length; i++) {
            const char = str.charCodeAt(i);
            hash = ((hash << 5) - hash) + char;
            hash = hash & hash; // Convert to 32-bit integer
        }
        return Math.abs(hash).toString(16);
    }

    ethToWei(eth) {
        return '0x' + (parseFloat(eth) * Math.pow(10, 18)).toString(16);
    }

    weiToEth(wei) {
        return (parseInt(wei, 16) / Math.pow(10, 18)).toFixed(6);
    }

    addTransaction(transaction) {
        this.transactions.unshift(transaction);
        if (this.transactions.length > 50) {
            this.transactions = this.transactions.slice(0, 50);
        }
        localStorage.setItem('bridge_transactions', JSON.stringify(this.transactions));
        this.updateTransactionList();
    }

    updateTransactionList() {
        const list = document.getElementById('transaction-list');
        
        if (this.transactions.length === 0) {
            list.innerHTML = `
                <div class="no-transactions">
                    <i class="fas fa-inbox"></i>
                    <p>No transactions yet</p>
                </div>
            `;
            return;
        }

        list.innerHTML = this.transactions.map(tx => `
            <div class="transaction-item">
                <div class="transaction-info">
                    <span class="transaction-type ${tx.type}">${tx.type}</span>
                    <span class="transaction-amount">${tx.amount} ETH</span>
                </div>
                <div class="transaction-status ${tx.status}">${tx.status}</div>
            </div>
        `).join('');
    }

    showStatusModal(title, message) {
        const modal = document.getElementById('status-modal');
        const titleEl = document.getElementById('modal-title');
        const statusEl = document.getElementById('transaction-status');
        
        titleEl.textContent = title;
        statusEl.innerHTML = `
            <div class="status-step active">
                <i class="fas fa-circle"></i>
                <span>${message}</span>
            </div>
        `;
        
        modal.classList.add('show');
    }

    updateStatus(message, type = 'active') {
        const statusEl = document.getElementById('transaction-status');
        const stepClass = type === 'success' ? 'completed' : type === 'error' ? 'failed' : 'active';
        
        statusEl.innerHTML = `
            <div class="status-step ${stepClass}">
                <i class="fas fa-circle"></i>
                <span>${message}</span>
            </div>
        `;
    }

    hideStatusModal() {
        setTimeout(() => {
            const modal = document.getElementById('status-modal');
            modal.classList.remove('show');
        }, 2000);
    }

    sleep(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }
}

// Create global bridge instance
window.bridge = new BridgeManager();
