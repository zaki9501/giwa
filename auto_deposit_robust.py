#!/usr/bin/env python3
"""
Robust Auto Deposit Script for GIWA ETH Bridging
This script automatically deposits ETH in batches using the existing TypeScript scripts.
"""

import os
import sys
import subprocess
import time
import threading
import queue
from decimal import Decimal, ROUND_DOWN

class RobustAutoDeposit:
    def __init__(self, target_amount: float, max_batch_size: float = 0.1):
        """
        Initialize the auto deposit bridge
        
        Args:
            target_amount: Total ETH amount to deposit (e.g., 10.0)
            max_batch_size: Maximum ETH per batch (e.g., 0.1)
        """
        self.target_amount = Decimal(str(target_amount))
        self.max_batch_size = Decimal(str(max_batch_size))
        
        # Calculate batches
        self.total_batches = int((self.target_amount / self.max_batch_size).quantize(Decimal('1'), rounding=ROUND_DOWN))
        self.remaining_amount = self.target_amount - (self.total_batches * self.max_batch_size)
        
        print(f"🎯 Target Amount: {self.target_amount} ETH")
        print(f"📦 Max Batch Size: {self.max_batch_size} ETH")
        print(f"🔄 Total Batches: {self.total_batches}")
        if self.remaining_amount > 0:
            print(f"➕ Final Batch: {self.remaining_amount} ETH")
        print("-" * 50)

    def run_deposit_script(self, amount: Decimal) -> bool:
        """Run the deposit script with a specific amount"""
        try:
            print(f"🚀 Depositing {amount} ETH...")
            
            # Start the process
            process = subprocess.Popen([
                'node', '--import=tsx', 'src/deposit_eth.ts'
            ], stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.PIPE, 
            text=True, cwd='.', bufsize=0)
            
            # Send the amount as input
            process.stdin.write(f"{amount}\n")
            process.stdin.flush()
            
            # Wait for completion with timeout
            try:
                stdout, stderr = process.communicate(timeout=600)  # 10 minute timeout
                
                if process.returncode == 0:
                    print(f"✅ Successfully deposited {amount} ETH")
                    # Print relevant output lines
                    for line in stdout.split('\n'):
                        if any(keyword in line.lower() for keyword in ['balance', 'transaction', 'confirmed', 'completed']):
                            print(f"   {line}")
                    return True
                else:
                    print(f"❌ Deposit failed:")
                    print(f"   Error: {stderr}")
                    return False
                    
            except subprocess.TimeoutExpired:
                print(f"⏰ Deposit timed out after 10 minutes")
                process.kill()
                return False
                
        except Exception as e:
            print(f"❌ Error during deposit: {e}")
            return False

    def run_auto_deposit(self):
        """Run the auto deposit process"""
        print("🔄 Starting Auto Deposit Process...")
        
        # Check if private key is set
        if not os.getenv('TEST_PRIVATE_KEY'):
            print("❌ TEST_PRIVATE_KEY environment variable not set!")
            print("Please set it with: export TEST_PRIVATE_KEY=0x...")
            return False
        
        total_deposited = Decimal('0')
        successful_deposits = 0
        failed_deposits = 0
        
        # Process full batches
        for i in range(self.total_batches):
            batch_num = i + 1
            print(f"\n📦 Processing Batch {batch_num}/{self.total_batches} ({self.max_batch_size} ETH)")
            
            success = self.run_deposit_script(self.max_batch_size)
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
                time.sleep(30)
        
        # Process remaining amount if any
        if self.remaining_amount > 0:
            print(f"\n📦 Processing Final Batch ({self.remaining_amount} ETH)")
            success = self.run_deposit_script(self.remaining_amount)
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

def main():
    """Main function"""
    print("🌉 GIWA Robust Auto Deposit Bridge")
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
        except KeyboardInterrupt:
            print("\n⏹️  Operation cancelled by user.")
            return
    
    # Validate inputs
    if target_amount <= 0:
        print("❌ Target amount must be greater than 0")
        return
    
    if max_batch_size <= 0 or max_batch_size > target_amount:
        print("❌ Max batch size must be greater than 0 and less than or equal to target amount")
        return
    
    # Create and run auto deposit
    bridge = RobustAutoDeposit(
        target_amount=target_amount,
        max_batch_size=max_batch_size
    )
    
    try:
        success = bridge.run_auto_deposit()
        if success:
            print("\n🎉 Auto deposit completed successfully!")
        else:
            print("\n⚠️  Auto deposit completed with some failures.")
    except KeyboardInterrupt:
        print("\n⏹️  Auto deposit interrupted by user.")
    except Exception as e:
        print(f"\n❌ Auto deposit failed with error: {e}")

if __name__ == "__main__":
    main()
