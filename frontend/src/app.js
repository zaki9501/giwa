// Main Application
class App {
    constructor() {
        this.init();
    }

    init() {
        console.log('🌉 GIWA ETH Bridge initialized');
        
        // Initialize transaction list
        window.bridge.updateTransactionList();
        
        // Update balances periodically
        this.startBalanceUpdates();
        
        // Check if wallet was previously connected
        this.checkPreviousConnection();
    }

    startBalanceUpdates() {
        // Update balances every 30 seconds
        setInterval(() => {
            if (window.wallet.isConnected) {
                window.ui.updateBalances();
            }
        }, 30000);
    }

    checkPreviousConnection() {
        // In a real app, you might want to check if the user was previously connected
        // and restore their session
        console.log('Checking for previous connection...');
    }
}

// Initialize app when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    window.app = new App();
});

// Handle page visibility changes
document.addEventListener('visibilitychange', () => {
    if (!document.hidden && window.wallet.isConnected) {
        window.ui.updateBalances();
    }
});

// Handle window focus
window.addEventListener('focus', () => {
    if (window.wallet.isConnected) {
        window.ui.updateBalances();
    }
});
