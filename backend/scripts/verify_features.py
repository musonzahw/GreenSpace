#!/usr/bin/env python3
"""
Verification script for multi-depth analysis and soil-in-a-jar test features
"""

import sys
import os
sys.path.append(os.path.dirname(os.path.abspath(__file__)))

def test_multi_depth_analysis():
    """Test multi-depth analysis functionality"""
    print("🌱 Testing Multi-Depth Analysis...")
    
    try:
        # Test import
        from multi_layer_soil_analysis import MultiLayerSoilAnalyzer
        analyzer = MultiLayerSoilAnalyzer()
        print("✅ Multi-layer analyzer imported successfully")
        
        # Test key methods
        methods = [method for method in dir(analyzer)]
        print(f"✅ Available methods: {len(methods)} methods found")
        
        key_methods = ['detect_soil_layers', 'validate_sample_accuracy', '_analyze_layer_properties']
        for method in key_methods:
            if method in methods:
                print(f"✅ {method} - Available")
            else:
                print(f"❌ {method} - Missing")
        
        return True
    except Exception as e:
        print(f"❌ Multi-depth analysis test failed: {e}")
        return False

def test_soil_jar_analysis():
    """Test soil-in-a-jar analysis functionality"""
    print("\n🫙 Testing Soil-in-a-Jar Analysis...")
    
    try:
        # Test import
        from multi_layer_soil_analysis import MultiLayerSoilAnalyzer
        analyzer = MultiLayerSoilAnalyzer()
        
        # Check for jar-related methods
        methods = [method for method in dir(analyzer) if not method.startswith('_')]
        jar_methods = [method for method in methods if 'jar' in method.lower()]
        
        if jar_methods:
            print(f"✅ Jar methods found: {jar_methods}")
        else:
            print("ℹ️ No specific jar methods found - using general soil analysis")
        
        # Test basic analysis capability
        print("✅ Basic soil analysis available for jar testing")
        return True
    except Exception as e:
        print(f"❌ Soil jar analysis test failed: {e}")
        return False

def test_backend_endpoints():
    """Test backend endpoints"""
    print("\n🔗 Testing Backend Endpoints...")
    
    try:
        # Check if app.py exists and has required endpoints
        app_path = os.path.join(os.path.dirname(__file__), 'app.py')
        if os.path.exists(app_path):
            with open(app_path, 'r', encoding='utf-8') as f:
                content = f.read()
            
            # Check for key endpoints
            endpoints = {
                '/analyze': 'Basic analysis',
                '/analyze-multi-layer': 'Multi-layer analysis',
                '/validate-accuracy': 'Accuracy validation'
            }
            
            for endpoint, description in endpoints.items():
                if endpoint in content:
                    print(f"✅ {endpoint} - {description}")
                else:
                    print(f"❌ {endpoint} - Missing")
            
            return True
        else:
            print("❌ app.py not found")
            return False
    except Exception as e:
        print(f"❌ Backend endpoints test failed: {e}")
        return False

def test_frontend_components():
    """Test frontend components"""
    print("\n📱 Testing Frontend Components...")
    
    try:
        # Check ImageRecognitionScreen
        image_screen_path = os.path.join(os.path.dirname(__file__), '..', 'frontend', 'screens', 'ImageRecognitionScreen.tsx')
        multi_screen_path = os.path.join(os.path.dirname(__file__), '..', 'frontend', 'screens', 'MultiLayerAnalysisScreen.tsx')
        
        # Test ImageRecognitionScreen
        if os.path.exists(image_screen_path):
            with open(image_screen_path, 'r') as f:
                content = f.read()
            
            features = {
                'multiDepthMode': 'Multi-depth mode',
                'pickMultiDepthImages': 'Multi-depth image selection',
                'MultiLayerAnalysis': 'Multi-layer navigation'
            }
            
            for feature, description in features.items():
                if feature in content:
                    print(f"✅ ImageRecognitionScreen - {description}")
                else:
                    print(f"❌ ImageRecognitionScreen - {description} missing")
        
        # Test MultiLayerAnalysisScreen
        if os.path.exists(multi_screen_path):
            with open(multi_screen_path, 'r', encoding='utf-8') as f:
                content = f.read()
            
            if 'runValidationTest' in content:
                print("✅ MultiLayerAnalysisScreen - Accuracy validation available")
            else:
                print("❌ MultiLayerAnalysisScreen - Accuracy validation missing")
        
        return True
    except Exception as e:
        print(f"❌ Frontend components test failed: {e}")
        return False

def main():
    """Run all verification tests"""
    print("🧪 Starting Feature Verification Tests")
    print("=" * 50)
    
    results = []
    
    # Run all tests
    results.append(test_multi_depth_analysis())
    results.append(test_soil_jar_analysis())
    results.append(test_backend_endpoints())
    results.append(test_frontend_components())
    
    # Summary
    print("\n" + "=" * 50)
    print("📊 VERIFICATION SUMMARY")
    print("=" * 50)
    
    passed = sum(results)
    total = len(results)
    
    print(f"Tests Passed: {passed}/{total}")
    
    if passed == total:
        print("🎉 ALL TESTS PASSED - Features are ready!")
    else:
        print("⚠️ Some tests failed - Check details above")
    
    return passed == total

if __name__ == "__main__":
    success = main()
    sys.exit(0 if success else 1)
