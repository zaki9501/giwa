# GIWA ETH Bridge - Full Stack Application

A complete web application for bridging ETH between Ethereum Sepolia and GIWA Sepolia with a modern frontend and backend API.

## 🌟 Features

### Frontend
- **Modern UI**: Beautiful, responsive design with gradient backgrounds and glassmorphism effects
- **Wallet Integration**: MetaMask connection with automatic network switching
- **Real-time Balances**: Live balance updates for both L1 and L2
- **Single & Batch Deposits**: Deposit ETH individually or in automated batches
- **Transaction History**: Track all your bridge transactions
- **Status Tracking**: Real-time transaction status with progress indicators
- **Mobile Responsive**: Works perfectly on all devices

### Backend
- **RESTful API**: Clean API endpoints for all bridge operations
- **Transaction Management**: Handle deposits, withdrawals, and status tracking
- **Balance Queries**: Get real-time balances from both chains
- **Error Handling**: Comprehensive error handling and logging
- **Scalable Architecture**: Ready for production deployment

### Bridge Operations
- **Deposit ETH**: Bridge from Ethereum to GIWA (1-3 minutes)
- **Withdraw ETH**: Bridge from GIWA to Ethereum (up to 7 days)
- **Batch Processing**: Automatically deposit large amounts in smaller batches
- **Transaction Tracking**: Monitor transaction status across both chains

## 🚀 Quick Start

### Prerequisites
- Node.js 18+
- pnpm
- MetaMask wallet
- Sepolia ETH for gas fees

### Installation

1. **Clone and install dependencies:**
```bash
git clone <repository-url>
cd giwa-bridging-eth
pnpm install
```

2. **Install backend dependencies:**
```bash
cd backend
pnpm install
cd ..
```

3. **Set up environment variables:**
```bash
cp backend/env.example backend/.env
# Edit backend/.env with your configuration
```

4. **Start the development servers:**
```bash
# Terminal 1: Start backend
cd backend
pnpm run dev

# Terminal 2: Start frontend (served by backend)
# The backend serves the frontend at http://localhost:3000
```

5. **Open your browser:**
```
http://localhost:3000
```

## 📁 Project Structure

```
giwa-bridging-eth/
├── frontend/                 # Frontend application
│   ├── index.html           # Main HTML file
│   ├── styles/
│   │   └── main.css         # CSS styles
│   └── src/
│       ├── config.js        # Configuration
│       ├── wallet.js        # Wallet management
│       ├── bridge.js        # Bridge operations
│       ├── ui.js           # UI management
│       └── app.js          # Main application
├── backend/                 # Backend API
│   ├── server.js           # Express server
│   ├── services/
│   │   └── bridgeService.js # Bridge service logic
│   └── package.json        # Backend dependencies
├── src/                    # Original CLI scripts
│   ├── config.ts          # Chain configuration
│   ├── deposit_eth.ts     # Deposit script
│   ├── withdraw_eth.ts    # Withdraw script
│   └── deposit_eth_direct.ts # Direct deposit script
├── auto_deposit_*.py      # Python auto deposit scripts
├── docker-compose.yml     # Docker configuration
└── README.md             # This file
```

## 🎯 Usage

### Web Interface

1. **Connect Wallet**: Click "Connect Wallet" and approve in MetaMask
2. **Switch to Sepolia**: The app will prompt you to switch to Sepolia testnet
3. **Check Balances**: Your L1 and L2 balances will be displayed
4. **Deposit ETH**: 
   - Enter amount and click "Deposit ETH"
   - For batch deposits, select "Batch Deposit" mode
5. **Withdraw ETH**: Enter amount and click "Withdraw ETH"
6. **Track Transactions**: View your transaction history

### Batch Deposits

For large amounts (e.g., 10 ETH in 0.1 ETH batches):

1. Select "Batch Deposit" mode
2. Enter total amount (10.0 ETH)
3. Enter batch size (0.1 ETH)
4. Click "Deposit ETH"
5. The app will automatically process 100 batches

### CLI Scripts

You can still use the original CLI scripts:

```bash
# Single deposit
pnpm run deposit

# Batch deposit
python3 auto_deposit_simple_fixed.py 10.0 0.1

# Direct deposit
node --import=tsx src/deposit_eth_direct.ts 0.1
```

## 🔧 Configuration

### Frontend Configuration
Edit `frontend/src/config.js`:
- Update RPC URLs
- Modify contract addresses
- Adjust gas limits and timeouts

### Backend Configuration
Edit `backend/.env`:
- Set PORT (default: 3000)
- Add PRIVATE_KEY for automated transactions
- Configure RPC URLs
- Add API keys

## 🌐 API Endpoints

### Health Check
```
GET /api/health
```

### Get Balance
```
GET /api/balance/:address?chain=l1|l2
```

### Deposit ETH
```
POST /api/deposit
{
  "amount": "0.1",
  "from": "0x...",
  "to": "0x..."
}
```

### Withdraw ETH
```
POST /api/withdraw
{
  "amount": "0.1",
  "from": "0x...",
  "to": "0x..."
}
```

### Get Transaction
```
GET /api/transaction/:hash?chain=l1|l2
```

### Get Transactions
```
GET /api/transactions/:address?limit=50&offset=0
```

## 🐳 Docker Deployment

1. **Build and run with Docker Compose:**
```bash
docker-compose up --build
```

2. **Access the application:**
```
http://localhost:80
```

## 🔒 Security Notes

- **Private Keys**: Never commit private keys to version control
- **Environment Variables**: Use `.env` files for sensitive configuration
- **HTTPS**: Use HTTPS in production
- **Input Validation**: All inputs are validated on both frontend and backend
- **Rate Limiting**: Consider adding rate limiting for production use

## 🚨 Important Notes

### Deposit Timing
- L1 deposit transactions take 1-3 minutes to be reflected on L2
- This delay ensures system stability and handles potential chain reorganizations

### Withdrawal Timing
- **Prove Wait Time**: Up to 2 hours to prove a withdrawal
- **Challenge Period**: 7 days to finalize a withdrawal (OP Stack security feature)

### Testnet Only
- This application is designed for Sepolia testnet usage
- Never use mainnet private keys with testnet applications

## 🛠️ Development

### Frontend Development
```bash
# The frontend is served by the backend in development
cd backend
pnpm run dev
```

### Backend Development
```bash
cd backend
pnpm run dev
```

### Adding New Features
1. Frontend: Add components in `frontend/src/`
2. Backend: Add routes in `backend/server.js`
3. Bridge Logic: Modify `backend/services/bridgeService.js`

## 📝 License

MIT License - see LICENSE file for details

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests if applicable
5. Submit a pull request

## 🆘 Support

For issues and questions:
- Check the console for error messages
- Ensure MetaMask is connected to Sepolia
- Verify you have sufficient ETH for gas fees
- Check network connectivity

---

**Built with ❤️ for the GIWA ecosystem**# giwa
