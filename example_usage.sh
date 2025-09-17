#!/bin/bash

# GIWA ETH Bridging - Example Usage Script
# This script demonstrates how to use the different bridging methods

echo "🌉 GIWA ETH Bridging - Example Usage"
echo "======================================"

# Check if private key is set
if [ -z "$TEST_PRIVATE_KEY" ]; then
    echo "❌ TEST_PRIVATE_KEY environment variable not set!"
    echo "Please set it with: export TEST_PRIVATE_KEY=0x..."
    exit 1
fi

echo "✅ Private key is set"
echo ""

# Function to show menu
show_menu() {
    echo "Choose an option:"
    echo "1. Manual Deposit (interactive)"
    echo "2. Manual Withdraw (interactive)"
    echo "3. Auto Deposit (batch processing)"
    echo "4. Auto Deposit with custom parameters"
    echo "5. Exit"
    echo ""
}

# Function for manual deposit
manual_deposit() {
    echo "🚀 Starting Manual Deposit..."
    echo "This will prompt you for the amount to deposit."
    echo ""
    pnpm run deposit
}

# Function for manual withdraw
manual_withdraw() {
    echo "🚀 Starting Manual Withdraw..."
    echo "This will prompt you for the amount to withdraw."
    echo ""
    pnpm run withdraw
}

# Function for auto deposit
auto_deposit() {
    echo "🚀 Starting Auto Deposit..."
    echo "This will prompt you for target amount and batch size."
    echo ""
    python3 auto_deposit_robust.py
}

# Function for custom auto deposit
custom_auto_deposit() {
    echo "🚀 Starting Custom Auto Deposit..."
    read -p "Enter target amount (ETH): " target_amount
    read -p "Enter max batch size (ETH): " batch_size
    
    if [ -z "$target_amount" ] || [ -z "$batch_size" ]; then
        echo "❌ Invalid input. Both values are required."
        return
    fi
    
    echo "Starting auto deposit with target: ${target_amount} ETH, batch size: ${batch_size} ETH"
    python3 auto_deposit_robust.py "$target_amount" "$batch_size"
}

# Main loop
while true; do
    show_menu
    read -p "Enter your choice (1-5): " choice
    
    case $choice in
        1)
            manual_deposit
            ;;
        2)
            manual_withdraw
            ;;
        3)
            auto_deposit
            ;;
        4)
            custom_auto_deposit
            ;;
        5)
            echo "👋 Goodbye!"
            exit 0
            ;;
        *)
            echo "❌ Invalid choice. Please enter 1-5."
            ;;
    esac
    
    echo ""
    read -p "Press Enter to continue..."
    echo ""
done

