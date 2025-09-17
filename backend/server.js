const express = require('express');
const cors = require('cors');
const path = require('path');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, '../frontend')));

// Import bridge operations
const { BridgeService } = require('./services/bridgeService');

const bridgeService = new BridgeService();

// Routes
app.get('/api/health', (req, res) => {
    res.json({ status: 'OK', timestamp: new Date().toISOString() });
});

app.get('/api/balance/:address', async (req, res) => {
    try {
        const { address } = req.params;
        const { chain } = req.query;
        
        const balance = await bridgeService.getBalance(address, chain);
        res.json({ balance });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.post('/api/deposit', async (req, res) => {
    try {
        const { amount, from, to } = req.body;
        
        const result = await bridgeService.initiateDeposit(amount, from, to);
        res.json(result);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.post('/api/withdraw', async (req, res) => {
    try {
        const { amount, from, to } = req.body;
        
        const result = await bridgeService.initiateWithdrawal(amount, from, to);
        res.json(result);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.get('/api/transaction/:hash', async (req, res) => {
    try {
        const { hash } = req.params;
        const { chain } = req.query;
        
        const transaction = await bridgeService.getTransaction(hash, chain);
        res.json(transaction);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.get('/api/transactions/:address', async (req, res) => {
    try {
        const { address } = req.params;
        const { limit = 50, offset = 0 } = req.query;
        
        const transactions = await bridgeService.getTransactions(address, limit, offset);
        res.json(transactions);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Serve frontend
app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, '../frontend/index.html'));
});

// Error handling middleware
app.use((error, req, res, next) => {
    console.error('Error:', error);
    res.status(500).json({ error: 'Internal server error' });
});

// Start server
app.listen(PORT, () => {
    console.log(`🌉 GIWA Bridge API running on port ${PORT}`);
    console.log(`Frontend available at http://localhost:${PORT}`);
});

module.exports = app;
