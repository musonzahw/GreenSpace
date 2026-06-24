#!/usr/bin/env python3
"""
Backend restart utility to ensure new code is loaded
"""

import os
import sys
import subprocess
import time
import psutil
import signal

def kill_python_processes():
    """Kill all Python processes"""
    print("🛑 Killing all Python processes...")
    
    killed_count = 0
    for proc in psutil.process_iter(['pid', 'name', 'cmdline']):
        try:
            if proc.info['name'] and 'python' in proc.info['name'].lower():
                print(f"   Killing process {proc.info['pid']}: {proc.info['name']}")
                proc.kill()
                killed_count += 1
        except (psutil.NoSuchProcess, psutil.AccessDenied):
            pass
    
    print(f"✅ Killed {killed_count} Python processes")
    return killed_count > 0

def kill_backend_on_port():
    """Kill any process using port 8080"""
    print("🛑 Checking for processes on port 8080...")
    
    try:
        # Find process using port 8080
        result = subprocess.run(['netstat', '-ano', '|', 'findstr', ':8080'], 
                              shell=True, capture_output=True, text=True)
        
        if result.stdout.strip():
            lines = result.stdout.strip().split('\n')
            for line in lines:
                parts = line.split()
                if len(parts) >= 5:
                    pid = parts[-1]
                    try:
                        print(f"   Killing process {pid} on port 8080")
                        os.kill(int(pid), signal.SIGTERM)
                        time.sleep(1)
                    except (ValueError, ProcessLookupError):
                        pass
            return True
        else:
            print("   No processes found on port 8080")
            return False
    except Exception as e:
        print(f"   Error checking port 8080: {e}")
        return False

def wait_for_processes_to_die():
    """Wait for processes to fully terminate"""
    print("⏳ Waiting for processes to terminate...")
    
    for i in range(5):
        time.sleep(1)
        
        # Check if any Python processes are still running
        python_running = False
        for proc in psutil.process_iter(['name']):
            try:
                if proc.info['name'] and 'python' in proc.info['name'].lower():
                    python_running = True
                    break
            except (psutil.NoSuchProcess, psutil.AccessDenied):
                pass
        
        if not python_running:
            print("✅ All Python processes terminated")
            return True
        
        print(f"   Still waiting... ({i+1}/5)")
    
    print("⚠️ Some processes may still be running")
    return False

def start_backend():
    """Start the backend server"""
    print("🚀 Starting backend server...")
    
    try:
        # Change to backend directory
        backend_dir = os.path.dirname(os.path.abspath(__file__))
        os.chdir(backend_dir)
        
        print(f"   Working directory: {backend_dir}")
        
        # Start the backend
        print("   Running: python app.py")
        subprocess.run(['python', 'app.py'])
        
    except KeyboardInterrupt:
        print("\n🛑 Backend stopped by user")
    except Exception as e:
        print(f"❌ Error starting backend: {e}")

def main():
    """Main restart process"""
    print("🔄 Backend Restart Utility")
    print("=" * 50)
    
    # Step 1: Kill Python processes
    python_killed = kill_python_processes()
    
    # Step 2: Kill processes on port 8080
    port_killed = kill_backend_on_port()
    
    # Step 3: Wait for processes to die
    if python_killed or port_killed:
        wait_for_processes_to_die()
    
    # Step 4: Start backend
    print("\n" + "=" * 50)
    start_backend()

if __name__ == "__main__":
    main()
