#!/usr/bin/env python3
"""
Simple frontend verification without encoding issues
"""

import os

def check_frontend_files():
    """Check if frontend files exist and have key features"""
    print("📱 Checking Frontend Files...")
    
    try:
        frontend_path = os.path.join(os.path.dirname(__file__), '..', 'frontend', 'screens')
        
        # Check ImageRecognitionScreen
        image_screen = os.path.join(frontend_path, 'ImageRecognitionScreen.tsx')
        if os.path.exists(image_screen):
            print("✅ ImageRecognitionScreen.tsx exists")
            
            # Check for key features using simple string search
            try:
                with open(image_screen, 'r', encoding='utf-8', errors='ignore') as f:
                    content = f.read()
                
                features = {
                    'multiDepthMode': 'Multi-depth mode',
                    'pickMultiDepthImages': 'Multi-depth image selection',
                    'MultiLayerAnalysis': 'Multi-layer navigation',
                    'proceedWithMultiDepthSampling': 'Multi-depth sampling'
                }
                
                for feature, description in features.items():
                    if feature in content:
                        print(f"✅ {description} - Available")
                    else:
                        print(f"❌ {description} - Missing")
                        
            except Exception as e:
                print(f"⚠️ Could not read ImageRecognitionScreen: {e}")
        else:
            print("❌ ImageRecognitionScreen.tsx not found")
        
        # Check MultiLayerAnalysisScreen
        multi_screen = os.path.join(frontend_path, 'MultiLayerAnalysisScreen.tsx')
        if os.path.exists(multi_screen):
            print("✅ MultiLayerAnalysisScreen.tsx exists")
            
            try:
                with open(multi_screen, 'r', encoding='utf-8', errors='ignore') as f:
                    content = f.read()
                
                if 'runValidationTest' in content:
                    print("✅ Accuracy validation - Available")
                else:
                    print("❌ Accuracy validation - Missing")
                    
                if 'validationResults' in content:
                    print("✅ Validation results display - Available")
                else:
                    print("❌ Validation results display - Missing")
                    
            except Exception as e:
                print(f"⚠️ Could not read MultiLayerAnalysisScreen: {e}")
        else:
            print("❌ MultiLayerAnalysisScreen.tsx not found")
        
        return True
        
    except Exception as e:
        print(f"❌ Frontend check failed: {e}")
        return False

if __name__ == "__main__":
    check_frontend_files()
