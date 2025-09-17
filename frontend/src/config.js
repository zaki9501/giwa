// GIWA Bridge Configuration
const CONFIG = {
    // Chain IDs
    L1_CHAIN_ID: 11155111, // Ethereum Sepolia
    L2_CHAIN_ID: 91342,    // GIWA Sepolia
    
    // RPC URLs
    L1_RPC_URL: 'https://sepolia.infura.io/v3/YOUR_INFURA_KEY', // Replace with your Infura key
    L2_RPC_URL: 'https://sepolia-rpc.giwa.io',
    
    // Contract Addresses
    CONTRACTS: {
        L1_STANDARD_BRIDGE: '0x77b2ffc0F57598cAe1DB76cb398059cF5d10A7E7',
        OPTIMISM_PORTAL: '0x956962C34687A954e611A83619ABaA37Ce6bC78A',
        L2_TO_L1_MESSAGE_PASSER: '0x4200000000000000000000000000000000000016',
        DISPUTE_GAME_FACTORY: '0x37347caB2afaa49B776372279143D71ad1f354F6',
        MULTICALL3: '0xcA11bde05977b3631167028862bE2a173976CA11'
    },
    
    // ABI for contracts (simplified)
    ABI: {
        L1_STANDARD_BRIDGE: [
            "function depositETH(uint32 _l2Gas, bytes calldata _data) external payable",
            "function finalizeETHWithdrawal(address _from, address _to, uint256 _amount, bytes calldata _data) external"
        ],
        OPTIMISM_PORTAL: [
            "function depositTransaction(address _to, uint256 _value, uint64 _gasLimit, bool _isCreation, bytes _data) external payable",
            "function proveWithdrawalTransaction(Tuple(uint256, address, address, uint256, uint256, bytes, uint256, bytes32, uint256) _tx, uint256 _l2OutputIndex, Tuple(bytes32, uint256, uint256, uint256) _outputRootProof, bytes[] _withdrawalProof) external",
            "function finalizeWithdrawalTransaction(Tuple(uint256, address, address, uint256, uint256, bytes, uint256, bytes32, uint256) _tx) external"
        ]
    },
    
    // Gas limits
    GAS_LIMITS: {
        DEPOSIT: 200000,
        WITHDRAW: 500000,
        PROVE: 300000,
        FINALIZE: 200000
    },
    
    // Timeouts (in milliseconds)
    TIMEOUTS: {
        TRANSACTION: 300000, // 5 minutes
        BATCH_DELAY: 60000   // 1 minute between batches
    }
};

// Export for use in other modules
window.CONFIG = CONFIG;
