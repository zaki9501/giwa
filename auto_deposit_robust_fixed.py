#!/usr/bin/env python3
"""
Robust Fixed Auto Deposit Script for GIWA ETH Bridging
This script handles errors better and includes retry logic.
"""

import os
import sys
import subprocess
import time
from decimal import Decimal, ROUND_DOWN

class RobustFixedAutoDeposit:
    def __init__(self, target_amount: float, max_batch_size: float = 0.1, max_retries: int = 3):
        """
        Initialize the auto deposit bridge
        
        Args:
            target_amount: Total ETH amount to deposit (e.g., 10.0)
            max_batch_size: Maximum ETH per batch (e.g., 0.1)
            max_retries: Maximum number of retries for failed deposits
        """
        self.target_amount = Decimal(str(target_amount))
        self.max_batch_size = Decimal(str(max_batch_size))
        self.max_retries = max_retries
        
        # Calculate batches
        self.total_batches = int((self.target_amount / self.max_batch_size).quantize(Decimal('1'), rounding=ROUND_DOWN))
        self.remaining_amount = self.target_amount - (self.total_batches * self.max_batch_size)
        
        print(f"🎯 Target Amount: {self.target_amount} ETH")
        print(f"📦 Max Batch Size: {self.max_batch_size} ETH")
        print(f"🔄 Total Batches: {self.total_batches}")
        print(f"🔄 Max Retries per batch: {self.max_retries}")
        if self.remaining_amount > 0:
            print(f"➕ Final Batch: {self.remaining_amount} ETH")
        print("-" * 50)

    def run_deposit_script(self, amount: Decimal, retry_count: int = 0) -> bool:
        """Run the direct deposit script with a specific amount and retry logic"""
        try:
            print(f"🚀 Depositing {amount} ETH... (Attempt {retry_count + 1}/{self.max_retries + 1})")
            
            # Use the direct deposit script
            result = subprocess.run([
                'node', '--import=tsx', 'src/deposit_eth_direct.ts', str(amount)
            ], capture_output=True, text=True, cwd='.', timeout=600)  # 10 minute timeout
            
            if result.returncode == 0:
                print(f"✅ Successfully deposited {amount} ETH")
                # Print relevant output lines
                for line in result.stdout.split('\n'):
                    if any(keyword in line.lower() for keyword in ['balance', 'transaction', 'confirmed', 'completed']):
                        print(f"   {line}")
                return True
            else:
                print(f"❌ Deposit failed (Attempt {retry_count + 1}):")
                print(f"   Error: {result.stderr}")
                
                # If we haven't exceeded max retries, wait and retry
                if retry_count < self.max_retries:
                    wait_time = (retry_count + 1) * 30  # Exponential backoff
                    print(f"⏳ Waiting {wait_time} seconds before retry...")
                    time.sleep(wait_time)
                    return self.run_deposit_script(amount, retry_count + 1)
                else:
                    print(f"❌ Max retries exceeded for this batch")
                    return False
                
        except subprocess.TimeoutExpired:
            print(f"⏰ Deposit timed out after 10 minutes (Attempt {retry_count + 1})")
            if retry_count < self.max_retries:
                wait_time = (retry_count + 1) * 30
                print(f"⏳ Waiting {wait_time} seconds before retry...")
                time.sleep(wait_time)
                return self.run_deposit_script(amount, retry_count + 1)
            return False
        except Exception as e:
            print(f"❌ Error during deposit (Attempt {retry_count + 1}): {e}")
            if retry_count < self.max_retries:
                wait_time = (retry_count + 1) * 30
                print(f"⏳ Waiting {wait_time} seconds before retry...")
                time.sleep(wait_time)
                return self.run_deposit_script(amount, retry_count + 1)
            return False

    def run_auto_deposit(self):
        """Run the auto deposit process"""
        print("🔄 Starting Robust Auto Deposit Process...")
        
        # Check if private key is set
        if not os.getenv('TEST_PRIVATE_KEY'):
            print("❌ TEST_PRIVATE_KEY environment variable not set!")
            print("Please set it with: export TEST_PRIVATE_KEY=0x...")
            return False
        
        total_deposited = Decimal('0')
        successful_deposits = 0
        failed_deposits = 0
        batch_num = 0
        
        # Continue depositing until we reach the target amount
        while total_deposited < self.target_amount:
            batch_num += 1
            remaining_needed = self.target_amount - total_deposited
            
            # Determine how much to deposit in this batch
            if remaining_needed >= self.max_batch_size:
                current_batch_amount = self.max_batch_size
            else:
                current_batch_amount = remaining_needed
            
            print(f"\n📦 Processing Batch {batch_num} ({current_batch_amount} ETH)")
            print(f"💰 Total deposited so far: {total_deposited} ETH")
            print(f"🎯 Target: {self.target_amount} ETH (Remaining: {remaining_needed} ETH)")
            
            success = self.run_deposit_script(current_batch_amount)
            if success:
                total_deposited += current_batch_amount
                successful_deposits += 1
                print(f"✅ Batch {batch_num} completed. Total deposited: {total_deposited} ETH")
            else:
                failed_deposits += 1
                print(f"❌ Batch {batch_num} failed after {self.max_retries + 1} attempts")
            
            # Check if we've reached the target
            if total_deposited >= self.target_amount:
                print(f"🎉 Target amount reached! Total deposited: {total_deposited} ETH")
                break
            
            # Wait between batches to avoid rate limiting (except for the last batch)
            if total_deposited < self.target_amount:
                print("⏳ Waiting 60 seconds before next batch...")
                time.sleep(60)
        
        # Summary
        print("\n" + "="*50)
        print("📊 ROBUST AUTO DEPOSIT SUMMARY")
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
    print("🌉 GIWA Robust Fixed Auto Deposit Bridge")
    print("="*50)
    
    # Get parameters from command line or user input
    if len(sys.argv) >= 3:
        target_amount = float(sys.argv[1])
        max_batch_size = float(sys.argv[2])
        max_retries = int(sys.argv[3]) if len(sys.argv) > 3 else 3
    else:
        try:
            target_amount = float(input("Enter target amount to deposit (ETH): "))
            max_batch_size = float(input("Enter max batch size (ETH, default 0.1): ") or "0.1")
            max_retries = int(input("Enter max retries per batch (default 3): ") or "3")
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
    bridge = RobustFixedAutoDeposit(
        target_amount=target_amount,
        max_batch_size=max_batch_size,
        max_retries=max_retries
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

