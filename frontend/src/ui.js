// UI Management
class UIManager {
    constructor() {
        this.initializeEventListeners();
        this.updateBalances();
    }

    initializeEventListeners() {
        // Wallet connection
        document.getElementById('connect-wallet').addEventListener('click', () => this.connectWallet());
        document.getElementById('disconnect-wallet').addEventListener('click', () => this.disconnectWallet());

        // Chain selection
        document.querySelectorAll('.chain-option').forEach(option => {
            option.addEventListener('click', () => this.selectChain(option));
        });
        document.getElementById('swap-chains').addEventListener('click', () => this.swapChains());

        // Bridge functionality
        document.getElementById('bridge-button').addEventListener('click', () => this.handleBridge());
        document.getElementById('max-amount').addEventListener('click', () => this.setMaxAmount());
        document.getElementById('batch-mode').addEventListener('change', (e) => this.toggleBatchSettings(e.target.checked));
        document.getElementById('bridge-amount').addEventListener('input', (e) => this.updateAmountDisplay(e.target.value));

        // Modal controls
        document.getElementById('close-modal').addEventListener('click', () => this.hideStatusModal());

        // Input validation
        document.getElementById('bridge-amount').addEventListener('input', (e) => this.validateAmount(e.target));
        document.getElementById('total-amount').addEventListener('input', (e) => this.validateAmount(e.target));
        document.getElementById('batch-size').addEventListener('input', (e) => this.validateAmount(e.target));
    }

    async connectWallet() {
        try {
            this.showLoading('Connecting wallet...');
            await window.wallet.connect();
            await window.wallet.switchToSepolia();
            this.updateBalances();
            this.showSuccess('Wallet connected successfully!');
        } catch (error) {
            this.showError('Failed to connect wallet: ' + error.message);
        } finally {
            this.hideLoading();
        }
    }

    async disconnectWallet() {
        window.wallet.disconnect();
        this.updateBalances();
        this.showSuccess('Wallet disconnected');
    }

    async handleDeposit() {
        if (!window.wallet.isConnected) {
            this.showError('Please connect your wallet first');
            return;
        }

        const mode = document.getElementById('deposit-mode').value;
        const amount = parseFloat(document.getElementById('deposit-amount').value);

        if (!amount || amount <= 0) {
            this.showError('Please enter a valid amount');
            return;
        }

        try {
            if (mode === 'batch') {
                const totalAmount = parseFloat(document.getElementById('total-amount').value);
                const batchSize = parseFloat(document.getElementById('batch-size').value);

                if (!totalAmount || totalAmount <= 0 || !batchSize || batchSize <= 0) {
                    this.showError('Please enter valid batch parameters');
                    return;
                }

                if (batchSize > totalAmount) {
                    this.showError('Batch size cannot be larger than total amount');
                    return;
                }

                await window.bridge.batchDeposit(totalAmount, batchSize);
            } else {
                await window.bridge.deposit(amount);
            }

            this.updateBalances();
            this.showSuccess('Transaction completed successfully!');
        } catch (error) {
            this.showError('Transaction failed: ' + error.message);
        }
    }

    async handleWithdraw() {
        if (!window.wallet.isConnected) {
            this.showError('Please connect your wallet first');
            return;
        }

        const amount = parseFloat(document.getElementById('withdraw-amount').value);

        if (!amount || amount <= 0) {
            this.showError('Please enter a valid amount');
            return;
        }

        try {
            await window.bridge.withdraw(amount);
            this.updateBalances();
            this.showSuccess('Withdrawal initiated successfully!');
        } catch (error) {
            this.showError('Withdrawal failed: ' + error.message);
        }
    }

    async setMaxDeposit() {
        try {
            if (!window.wallet.isConnected) {
                this.showError('Please connect your wallet first');
                return;
            }

            const l1Balance = await window.wallet.getBalance(CONFIG.L1_CHAIN_ID);
            document.getElementById('deposit-amount').value = l1Balance;
        } catch (error) {
            console.error('Failed to get L1 balance:', error);
            this.showError('Failed to get L1 balance');
        }
    }

    async setMaxWithdraw() {
        try {
            if (!window.wallet.isConnected) {
                this.showError('Please connect your wallet first');
                return;
            }

            const l2Balance = await window.wallet.getBalance(CONFIG.L2_CHAIN_ID);
            document.getElementById('withdraw-amount').value = l2Balance;
        } catch (error) {
            console.error('Failed to get L2 balance:', error);
            this.showError('Failed to get L2 balance');
        }
    }

    toggleBatchSettings(mode) {
        const batchSettings = document.getElementById('batch-settings');
        const depositAmount = document.getElementById('deposit-amount');
        
        if (mode === 'batch') {
            batchSettings.style.display = 'block';
            depositAmount.placeholder = 'Enter batch size';
        } else {
            batchSettings.style.display = 'none';
            depositAmount.placeholder = '0.1';
        }
    }

    validateAmount(input) {
        const value = parseFloat(input.value);
        if (value < 0) {
            input.value = '0';
        }
    }

    async updateBalances() {
        if (!window.wallet.isConnected) {
            document.getElementById('l1-balance').textContent = '-';
            document.getElementById('l2-balance').textContent = '-';
            document.getElementById('l1-balance-display').textContent = '-';
            document.getElementById('l2-balance-display').textContent = '-';
            return;
        }

        try {
            // Fetch L1 balance
            const l1Balance = await window.wallet.getBalance(CONFIG.L1_CHAIN_ID);
            document.getElementById('l1-balance').textContent = l1Balance + ' ETH';
            document.getElementById('l1-balance-display').textContent = l1Balance + ' ETH';

            // Fetch L2 balance using GIWA explorer API
            const l2Balance = await window.wallet.getBalance(CONFIG.L2_CHAIN_ID);
            document.getElementById('l2-balance').textContent = l2Balance + ' ETH';
            document.getElementById('l2-balance-display').textContent = l2Balance + ' ETH';
        } catch (error) {
            console.error('Failed to update balances:', error);
            // Show error state
            document.getElementById('l1-balance').textContent = 'Error';
            document.getElementById('l2-balance').textContent = 'Error';
            document.getElementById('l1-balance-display').textContent = 'Error';
            document.getElementById('l2-balance-display').textContent = 'Error';
        }
    }

    showLoading(message) {
        const btn = event.target;
        const originalText = btn.innerHTML;
        btn.innerHTML = `<i class="fas fa-spinner fa-spin"></i> ${message}`;
        btn.disabled = true;
        
        // Store original text for restoration
        btn.dataset.originalText = originalText;
    }

    hideLoading() {
        const btn = event.target;
        if (btn.dataset.originalText) {
            btn.innerHTML = btn.dataset.originalText;
            btn.disabled = false;
        }
    }

    showSuccess(message) {
        this.showNotification(message, 'success');
    }

    showError(message) {
        this.showNotification(message, 'error');
    }

    showNotification(message, type) {
        // Create notification element
        const notification = document.createElement('div');
        notification.className = `notification ${type}`;
        notification.innerHTML = `
            <i class="fas fa-${type === 'success' ? 'check-circle' : 'exclamation-circle'}"></i>
            <span>${message}</span>
        `;

        // Add styles
        notification.style.cssText = `
            position: fixed;
            top: 20px;
            right: 20px;
            background: ${type === 'success' ? '#28a745' : '#dc3545'};
            color: white;
            padding: 1rem 1.5rem;
            border-radius: 8px;
            box-shadow: 0 4px 12px rgba(0,0,0,0.15);
            z-index: 1000;
            display: flex;
            align-items: center;
            gap: 0.5rem;
            animation: slideIn 0.3s ease-out;
        `;

        document.body.appendChild(notification);

        // Remove after 5 seconds
        setTimeout(() => {
            notification.style.animation = 'slideOut 0.3s ease-in';
            setTimeout(() => {
                if (notification.parentNode) {
                    notification.parentNode.removeChild(notification);
                }
            }, 300);
        }, 5000);
    }

    hideStatusModal() {
        const modal = document.getElementById('status-modal');
        modal.classList.remove('show');
    }

    selectChain(option) {
        // Remove active class from all options
        document.querySelectorAll('.chain-option').forEach(opt => opt.classList.remove('active'));
        
        // Add active class to selected option
        option.classList.add('active');
        
        // Update bridge button text and icon
        this.updateBridgeButton();
    }

    swapChains() {
        const l1Option = document.querySelector('[data-chain="l1"]');
        const l2Option = document.querySelector('[data-chain="l2"]');
        
        // Swap active states
        if (l1Option.classList.contains('active')) {
            l1Option.classList.remove('active');
            l2Option.classList.add('active');
        } else {
            l2Option.classList.remove('active');
            l1Option.classList.add('active');
        }
        
        // Update bridge button
        this.updateBridgeButton();
    }

    updateBridgeButton() {
        const activeChain = document.querySelector('.chain-option.active');
        const bridgeText = document.getElementById('bridge-text');
        const bridgeIcon = document.querySelector('#bridge-button i');
        
        if (activeChain.dataset.chain === 'l1') {
            bridgeText.textContent = 'Bridge to GIWA';
            bridgeIcon.className = 'fas fa-arrow-right';
        } else {
            bridgeText.textContent = 'Bridge to Ethereum';
            bridgeIcon.className = 'fas fa-arrow-left';
        }
    }

    async setMaxAmount() {
        const activeChain = document.querySelector('.chain-option.active');
        const amountInput = document.getElementById('bridge-amount');
        
        try {
            let balance;
            if (activeChain.dataset.chain === 'l1') {
                balance = await window.wallet.getBalance(CONFIG.L1_CHAIN_ID);
            } else {
                balance = await window.wallet.getBalance(CONFIG.L2_CHAIN_ID);
            }
            
            amountInput.value = balance;
        } catch (error) {
            console.error('Error getting balance:', error);
            this.showError('Failed to get balance');
        }
    }

    updateAmountDisplay(value) {
        document.getElementById('bridge-amount-display').textContent = value || '0.0';
        document.getElementById('receive-amount').textContent = value ? `${value} ETH` : '-';
    }

    async handleBridge() {
        const activeChain = document.querySelector('.chain-option.active');
        const amount = parseFloat(document.getElementById('bridge-amount').value);
        const isBatchMode = document.getElementById('batch-mode').checked;
        
        if (!amount || amount <= 0) {
            this.showError('Please enter a valid amount');
            return;
        }

        // Update transaction details
        this.updateTransactionDetails(amount);

        try {
            if (activeChain.dataset.chain === 'l1') {
                // Bridge from L1 to L2 (Deposit)
                if (isBatchMode) {
                    const totalAmount = parseFloat(document.getElementById('total-amount').value);
                    const batchSize = parseFloat(document.getElementById('batch-size').value);
                    
                    if (!totalAmount || !batchSize) {
                        this.showError('Please enter total amount and batch size for batch mode');
                        return;
                    }
                    
                    await window.bridge.batchDeposit(totalAmount, batchSize);
                } else {
                    await window.bridge.deposit(amount);
                }
            } else {
                // Bridge from L2 to L1 (Withdraw)
                await window.bridge.withdraw(amount);
            }
        } catch (error) {
            console.error('Bridge error:', error);
            this.showError(error.message);
        }
    }

    updateTransactionDetails(amount) {
        // Update recipient address
        if (window.wallet.isConnected) {
            document.getElementById('recipient-address').textContent = window.wallet.account;
        }
        
        // Update transaction fees (estimated)
        const estimatedFee = (amount * 0.001).toFixed(6);
        document.getElementById('tx-fees').textContent = `${estimatedFee} ETH`;
        
        // Update receive amount
        document.getElementById('receive-amount').textContent = `${amount} ETH`;
    }
}

// Add CSS animations
const style = document.createElement('style');
style.textContent = `
    @keyframes slideIn {
        from { transform: translateX(100%); opacity: 0; }
        to { transform: translateX(0); opacity: 1; }
    }
    
    @keyframes slideOut {
        from { transform: translateX(0); opacity: 1; }
        to { transform: translateX(100%); opacity: 0; }
    }
`;
document.head.appendChild(style);

// Create global UI instance
window.ui = new UIManager();
