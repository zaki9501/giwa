#!/usr/bin/env python3
"""
Auto Deposit Script for GIWA ETH Bridging
This script automatically deposits ETH in batches until reaching a target amount.
"""

import asyncio
import json
import os
import sys
from decimal import Decimal, ROUND_DOWN
from typing import Optional
import subprocess
import time

class AutoDepositBridge:
    def __init__(self, target_amount: float, max_batch_size: float = 0.1, 
                 private_key: Optional[str] = None, rpc_url: str = "https://sepolia-rpc.giwa.io"):
        """
        Initialize the auto deposit bridge
        
        Args:
            target_amount: Total ETH amount to deposit (e.g., 10.0)
            max_batch_size: Maximum ETH per batch (e.g., 0.1)
            private_key: Wallet private key (if not provided, will use TEST_PRIVATE_KEY env var)
            rpc_url: RPC URL for the network
        """
        self.target_amount = Decimal(str(target_amount))
        self.max_batch_size = Decimal(str(max_batch_size))
        self.private_key = private_key or os.getenv('TEST_PRIVATE_KEY')
        self.rpc_url = rpc_url
        
        if not self.private_key:
            raise ValueError("Private key must be provided either as parameter or TEST_PRIVATE_KEY environment variable")
        
        # Calculate number of batches needed
        self.total_batches = int((self.target_amount / self.max_batch_size).quantize(Decimal('1'), rounding=ROUND_DOWN))
        self.remaining_amount = self.target_amount - (self.total_batches * self.max_batch_size)
        
        print(f"🎯 Target Amount: {self.target_amount} ETH")
        print(f"📦 Max Batch Size: {self.max_batch_size} ETH")
        print(f"🔄 Total Batches: {self.total_batches}")
        if self.remaining_amount > 0:
            print(f"➕ Final Batch: {self.remaining_amount} ETH")
        print("-" * 50)

    async def get_balance(self) -> Decimal:
        """Get current L1 ETH balance"""
        try:
            # Use Node.js script to get balance
            result = subprocess.run([
                'node', '--import=tsx', '-e', f'''
                import {{publicClientL1, account}} from './src/config.js';
                import {{formatEther}} from "viem";
                
                async function getBalance() {{
                    const balance = await publicClientL1.getBalance({{ address: account.address }});
                    console.log(formatEther(balance));
                }}
                getBalance().catch(console.error);
                '''
            ], capture_output=True, text=True, cwd='.')
            
            if result.returncode == 0:
                return Decimal(result.stdout.strip())
            else:
                print(f"❌ Error getting balance: {result.stderr}")
                return Decimal('0')
        except Exception as e:
            print(f"❌ Error getting balance: {e}")
            return Decimal('0')

    async def execute_deposit(self, amount: Decimal) -> bool:
        """Execute a single deposit transaction"""
        try:
            print(f"🚀 Depositing {amount} ETH...")
            
            # Create a temporary script for this deposit
            script_content = f'''
import {{publicClientL1, publicClientL2, account, walletClientL1}} from './config.js';
import {{formatEther, parseEther}} from "viem";
import {{getL2TransactionHashes}} from "viem/op-stack";

async function deposit() {{
    try {{
        const l1Balance = await publicClientL1.getBalance({{ address: account.address }});
        console.log(`L1 Balance: ${{formatEther(l1Balance)}} ETH`);

        const depositArgs = await publicClientL2.buildDepositTransaction({{
            mint: parseEther("{amount}"),
            to: account.address,
        }});

        const depositHash = await walletClientL1.depositTransaction(depositArgs);
        console.log(`Deposit transaction hash on L1: ${{depositHash}}`);

        const depositReceipt = await publicClientL1.waitForTransactionReceipt({{ hash: depositHash }});
        console.log('L1 transaction confirmed:', depositReceipt);

        const [l2Hash] = getL2TransactionHashes(depositReceipt);
        console.log(`Corresponding L2 transaction hash: ${{l2Hash}}`);

        const l2Receipt = await publicClientL2.waitForTransactionReceipt({{
            hash: l2Hash,
        }});
        console.log('L2 transaction confirmed:', l2Receipt);
        console.log('Deposit completed successfully!');
    }} catch (error) {{
        console.error('Deposit failed:', error);
        process.exit(1);
    }}
}}

deposit();
'''
            
            # Write temporary script
            with open('temp_deposit.js', 'w') as f:
                f.write(script_content)
            
            # Execute the deposit
            result = subprocess.run([
                'node', '--import=tsx', 'temp_deposit.js'
            ], capture_output=True, text=True, cwd='.')
            
            # Clean up temporary file
            if os.path.exists('temp_deposit.js'):
                os.remove('temp_deposit.js')
            
            if result.returncode == 0:
                print(f"✅ Successfully deposited {amount} ETH")
                return True
            else:
                print(f"❌ Deposit failed: {result.stderr}")
                return False
                
        except Exception as e:
            print(f"❌ Error during deposit: {e}")
            return False

    async def run_auto_deposit(self):
        """Run the auto deposit process"""
        print("🔄 Starting Auto Deposit Process...")
        
        # Check initial balance
        initial_balance = await self.get_balance()
        print(f"💰 Initial L1 Balance: {initial_balance} ETH")
        
        if initial_balance < self.target_amount:
            print(f"❌ Insufficient balance! Need {self.target_amount} ETH but only have {initial_balance} ETH")
            return False
        
        total_deposited = Decimal('0')
        successful_deposits = 0
        failed_deposits = 0
        
        # Process full batches
        for i in range(self.total_batches):
            batch_num = i + 1
            print(f"\n📦 Processing Batch {batch_num}/{self.total_batches} ({self.max_batch_size} ETH)")
            
            success = await self.execute_deposit(self.max_batch_size)
            if success:
                total_deposited += self.max_batch_size
                successful_deposits += 1
                print(f"✅ Batch {batch_num} completed. Total deposited: {total_deposited} ETH")
            else:
                failed_deposits += 1
                print(f"❌ Batch {batch_num} failed")
            
            # Wait between batches to avoid rate limiting
            if batch_num < self.total_batches:
                print("⏳ Waiting 30 seconds before next batch...")
                await asyncio.sleep(30)
        
        # Process remaining amount if any
        if self.remaining_amount > 0:
            print(f"\n📦 Processing Final Batch ({self.remaining_amount} ETH)")
            success = await self.execute_deposit(self.remaining_amount)
            if success:
                total_deposited += self.remaining_amount
                successful_deposits += 1
                print(f"✅ Final batch completed. Total deposited: {total_deposited} ETH")
            else:
                failed_deposits += 1
                print(f"❌ Final batch failed")
        
        # Summary
        print("\n" + "="*50)
        print("📊 AUTO DEPOSIT SUMMARY")
        print("="*50)
        print(f"🎯 Target Amount: {self.target_amount} ETH")
        print(f"✅ Successfully Deposited: {total_deposited} ETH")
        print(f"📦 Successful Batches: {successful_deposits}")
        print(f"❌ Failed Batches: {failed_deposits}")
        
        if total_deposited >= self.target_amount:
            print("🎉 Target amount reached successfully!")
        else:
            remaining = self.target_amount - total_deposited
            print(f"⚠️  Target not fully reached. Remaining: {remaining} ETH")
        
        return total_deposited >= self.target_amount

async def main():
    """Main function"""
    print("🌉 GIWA Auto Deposit Bridge")
    print("="*50)
    
    # Get parameters from command line or user input
    if len(sys.argv) >= 3:
        target_amount = float(sys.argv[1])
        max_batch_size = float(sys.argv[2])
    else:
        try:
            target_amount = float(input("Enter target amount to deposit (ETH): "))
            max_batch_size = float(input("Enter max batch size (ETH, default 0.1): ") or "0.1")
        except ValueError:
            print("❌ Invalid input. Please enter valid numbers.")
            return
    
    # Check if private key is set
    private_key = os.getenv('TEST_PRIVATE_KEY')
    if not private_key:
        print("❌ TEST_PRIVATE_KEY environment variable not set!")
        print("Please set it with: export TEST_PRIVATE_KEY=0x...")
        return
    
    # Create and run auto deposit
    bridge = AutoDepositBridge(
        target_amount=target_amount,
        max_batch_size=max_batch_size,
        private_key=private_key
    )
    
    try:
        success = await bridge.run_auto_deposit()
        if success:
            print("\n🎉 Auto deposit completed successfully!")
        else:
            print("\n⚠️  Auto deposit completed with some failures.")
    except KeyboardInterrupt:
        print("\n⏹️  Auto deposit interrupted by user.")
    except Exception as e:
        print(f"\n❌ Auto deposit failed with error: {e}")

if __name__ == "__main__":
    asyncio.run(main())
