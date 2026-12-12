# Soil structure and color analysis helpers for backend/app.py
import cv2
import numpy as np
from sklearn.cluster import KMeans

# Import multi-layer analysis
try:
    from multi_layer_soil_analysis import MultiLayerSoilAnalyzer
    MULTI_LAYER_AVAILABLE = True
except ImportError:
    MULTI_LAYER_AVAILABLE = False
    print("Warning: Multi-layer soil analysis not available")

def enhanced_color_analysis(np_img, green_mask):
    """
    Enhanced color analysis using multiple color spaces and features
    - HSV: Hue, Saturation, Value for soil richness
    - LAB: Lightness, A, B channels for better color separation
    - Histogram: Color distribution analysis
    """
    soil_pixels = np_img[~green_mask]
    if soil_pixels.size == 0:
        return {
            'avg_r': 0, 'avg_g': 0, 'avg_b': 0,
            'saturation': 0, 'lightness': 0,
            'dominant_colors': [], 'color_variance': 0
        }
    
    # Ensure image is in RGB format before color conversion
    if len(soil_pixels.shape) == 2:  # Grayscale image
        # Convert grayscale to RGB
        soil_pixels_rgb = cv2.cvtColor(soil_pixels, cv2.COLOR_GRAY2RGB)
    elif soil_pixels.shape[2] == 4:  # RGBA image
        # Convert RGBA to RGB
        soil_pixels_rgb = cv2.cvtColor(soil_pixels, cv2.COLOR_RGBA2RGB)
    else:
        # Assume RGB or use as-is
        soil_pixels_rgb = soil_pixels
    
    # Enhanced color space analysis
    hsv = cv2.cvtColor(soil_pixels_rgb, cv2.COLOR_RGB2HSV)
    lab = cv2.cvtColor(soil_pixels_rgb, cv2.COLOR_RGB2LAB)
    
    # Extract color features
    avg_color = np.mean(soil_pixels_rgb, axis=0)
    avg_r, avg_g, avg_b = avg_color
    
    # HSV features
    avg_hue = np.mean(hsv[:,:,0])
    avg_saturation = np.mean(hsv[:,:,1])  # Soil richness indicator
    avg_value = np.mean(hsv[:,:,2])     # Overall brightness
    
    # LAB features (better for soil analysis)
    avg_lightness = np.mean(lab[:,:,0])  # Perceived brightness
    avg_a = np.mean(lab[:,:,1])          # Red-Green axis
    avg_b_lab = np.mean(lab[:,:,2])        # Yellow-Blue axis
    
    # Color histogram analysis
    color_hist_r = cv2.calcHist([soil_pixels_rgb], [0], None, [16], [0, 256])
    color_hist_g = cv2.calcHist([soil_pixels_rgb], [1], None, [16], [0, 256])
    color_hist_b = cv2.calcHist([soil_pixels_rgb], [2], None, [16], [0, 256])
    
    # Color variance (texture indicator)
    color_variance = np.var(soil_pixels_rgb, axis=0).sum() if 'soil_pixels_rgb' in locals() else np.var(soil_pixels, axis=0).sum()
    
    # Dominant color extraction
    try:
        # Reshape for k-means
        soil_pixels_reshaped = soil_pixels_rgb.reshape(-1, 3)
        kmeans = KMeans(n_clusters=3, random_state=42, n_init=10)
        kmeans.fit(soil_pixels_reshaped)
        dominant_colors = kmeans.cluster_centers_.tolist()
    except:
        dominant_colors = [avg_color.tolist()]
    
    return {
        'avg_r': avg_r, 'avg_g': avg_g, 'avg_b': avg_b,
        'avg_hue': avg_hue, 'avg_saturation': avg_saturation, 'avg_value': avg_value,
        'avg_lightness': avg_lightness, 'avg_a': avg_a, 'avg_b_lab': avg_b_lab,
        'color_hist_r': color_hist_r, 'color_hist_g': color_hist_g, 'color_hist_b': color_hist_b,
        'color_variance': color_variance,
        'dominant_colors': dominant_colors
    }

def advanced_texture_analysis(np_img, green_mask):
    """
    Advanced texture analysis using multiple descriptors
    - GLCM: Gray-Level Co-occurrence Matrix for texture patterns
    - Gabor filters: Multi-scale texture analysis
    - Statistical features: Variance, entropy, etc.
    """
    # Focus on non-green (soil) areas
    non_green_mask = ~green_mask
    soil_gray = cv2.cvtColor(np_img, cv2.COLOR_RGB2GRAY)[non_green_mask]
    
    if soil_gray.size == 0:
        return {
            'laplacian_var': 0, 'entropy': 0, 'contrast': 0,
            'homogeneity': 0, 'energy': 0, 'gabor_mean': 0
        }
    
    # Traditional Laplacian variance
    laplacian_var = float(cv2.Laplacian(soil_gray, cv2.CV_64F).var())
    
    # Entropy (texture complexity)
    hist = cv2.calcHist([soil_gray], [0], None, [256], [0, 256])
    hist = hist.ravel() / hist.sum()
    entropy = -np.sum(hist * np.log2(hist + 1e-10))
    
    # GLCM features (Gray-Level Co-occurrence Matrix)
    try:
        from skimage.feature import graycomatrix, graycoprops
        glcm = graycomatrix(soil_gray, distances=[1], angles=[0], levels=256, symmetric=True, normed=True)
        contrast = graycoprops(glcm, 'contrast')[0]
        homogeneity = graycoprops(glcm, 'homogeneity')[0]
        energy = graycoprops(glcm, 'energy')[0]
    except ImportError:
        # Fallback if skimage not available
        contrast = laplacian_var / 100  # Approximate contrast
        homogeneity = 1 / (1 + laplacian_var / 1000)  # Approximate homogeneity
        energy = 1 / (1 + entropy)  # Approximate energy
    
    # Gabor filters for multi-scale texture
    try:
        # Multiple scales and orientations
        gabor_responses = []
        for theta in [0, 45, 90, 135]:
            for frequency in [0.1, 0.3, 0.5]:
                real, imag = cv2.getGaborKernel((15, 15), 3, np.radians(theta), frequency, 0.5, 0, ktype=cv2.CV_32F)
                filtered = cv2.filter2D(soil_gray, cv2.CV_8UC3, real + imag)
                gabor_responses.append(np.mean(filtered))
        
        gabor_mean = np.mean(gabor_responses)
    except:
        gabor_mean = laplacian_var
    
    return {
        'laplacian_var': laplacian_var,
        'entropy': entropy,
        'contrast': contrast,
        'homogeneity': homogeneity,
        'energy': energy,
        'gabor_mean': gabor_mean
    }

def enhanced_soil_classification(color_features, texture_features):
    """
    Enhanced soil classification using ensemble of features
    """
    # Enhanced color heuristics
    is_dark = color_features['avg_lightness'] < 50  # LAB lightness
    is_brown = (color_features['avg_a'] > 5 and color_features['avg_b_lab'] > 10)
    is_reddish = (color_features['avg_a'] > 15 and color_features['avg_saturation'] > 30)
    is_desert = (color_features['avg_value'] > 200 and color_features['avg_saturation'] < 20)
    
    # Enhanced texture heuristics
    has_good_structure = texture_features['contrast'] > 50 and texture_features['homogeneity'] > 0.3
    has_fine_texture = texture_features['entropy'] > 4 and texture_features['gabor_mean'] > 20
    has_coarse_texture = texture_features['laplacian_var'] < 15
    
    # Ensemble classification with confidence scoring
    classification_scores = {}
    
    # Sandy soil (low fertility)
    sandy_score = 0
    if is_desert and has_coarse_texture:
        sandy_score += 0.4
    if color_features['color_variance'] > 5000:  # High variance = sand
        sandy_score += 0.3
    if texture_features['homogeneity'] < 0.2:  # Low homogeneity = sand
        sandy_score += 0.3
    classification_scores['sandy'] = sandy_score
    
    # Clay soil (medium-high fertility)
    clay_score = 0
    if is_reddish and has_good_structure:
        clay_score += 0.4
    if texture_features['contrast'] > 100:
        clay_score += 0.3
    if color_features['avg_saturation'] > 40:
        clay_score += 0.3
    classification_scores['clay'] = clay_score
    
    # Loam soil (high fertility) - ideal agricultural soil
    loam_score = 0
    if is_dark and is_brown and has_fine_texture:
        loam_score += 0.5
    if 30 < color_features['avg_saturation'] < 60:  # Moderate saturation
        loam_score += 0.2
    if 50 < texture_features['contrast'] < 150:  # Moderate contrast
        loam_score += 0.2
    if texture_features['homogeneity'] > 0.4:  # Good homogeneity
        loam_score += 0.1
    classification_scores['loam'] = loam_score
    
    # Determine best classification
    best_soil_type = max(classification_scores, key=classification_scores.get)
    confidence = classification_scores[best_soil_type]
    
    return {
        'soil_type': best_soil_type,
        'confidence': min(confidence, 0.95),  # Cap at 95%
        'all_scores': classification_scores,
        'fertility_level': get_fertility_level(best_soil_type, confidence)
    }

def classify_visual_soil_texture(np_img, green_mask=None):
    """Estimate soil texture class from visible color and surface variation cues."""
    if np_img is None or np_img.ndim != 3 or np_img.shape[2] < 3 or np_img.size == 0:
        raise ValueError("Expected a non-empty RGB image")

    rgb_image = np.asarray(np_img[:, :, :3], dtype=np.uint8)
    candidate_mask = np.ones(rgb_image.shape[:2], dtype=bool)
    if green_mask is not None:
        if green_mask.shape != rgb_image.shape[:2]:
            raise ValueError("green_mask dimensions must match the image")
        candidate_mask &= ~green_mask.astype(bool)

    hsv_image = cv2.cvtColor(rgb_image, cv2.COLOR_RGB2HSV)
    blue_sky_mask = (
        (hsv_image[:, :, 0] >= 90)
        & (hsv_image[:, :, 0] <= 140)
        & (hsv_image[:, :, 1] > 45)
    )
    candidate_mask &= ~blue_sky_mask
    soil_pixels = rgb_image[candidate_mask]
    if soil_pixels.shape[0] < 16:
        return {
            'soil_type': 'unknown',
            'confidence': 0.0,
            'scores': {
                soil_type: 0.0
                for soil_type in ('clay', 'sandy', 'silty', 'peaty', 'chalky', 'loamy')
            },
            'evidence': 'Not enough visible soil pixels to estimate texture.',
            'classification_method': 'visual_heuristic'
        }

    median_rgb = np.median(soil_pixels, axis=0)
    median_hsv = np.median(hsv_image[candidate_mask], axis=0)
    brightness = float(cv2.cvtColor(
        median_rgb.astype(np.uint8).reshape(1, 1, 3), cv2.COLOR_RGB2GRAY
    )[0, 0])
    saturation = float(median_hsv[1])
    redness = float(median_rgb[0] - median_rgb[1])
    yellowness = float(median_rgb[1] - median_rgb[2])
    color_variation = float(np.mean(np.std(soil_pixels.astype(np.float32), axis=0)))

    def between(value, low, high):
        return float(np.clip(min(value - low, high - value) / max((high - low) / 2, 1), 0, 1))

    def above(value, threshold, span):
        return float(np.clip((value - threshold) / span, 0, 1))

    def below(value, threshold, span):
        return float(np.clip((threshold - value) / span, 0, 1))

    scores = {
        'clay': (
            0.55 * above(redness, 28, 45)
            + 0.25 * above(saturation, 40, 100)
            + 0.20 * between(brightness, 65, 185)
        ),
        'sandy': (
            0.40 * above(brightness, 135, 90)
            + 0.35 * above(yellowness, 12, 55)
            + 0.15 * above(saturation, 18, 90)
            + 0.10 * above(color_variation, 8, 35)
        ),
        'silty': (
            0.40 * between(brightness, 90, 195)
            + 0.35 * below(saturation, 65, 65)
            + 0.25 * below(abs(redness) + abs(yellowness), 55, 55)
        ),
        'peaty': (
            0.65 * below(brightness, 125, 125)
            + 0.20 * below(saturation, 100, 100)
            + 0.15 * above(yellowness, 5, 50)
        ),
        'chalky': (
            0.60 * above(brightness, 175, 80)
            + 0.40 * below(saturation, 55, 55)
        ),
        'loamy': (
            0.30 * between(brightness, 65, 160)
            + 0.30 * above(redness, 2, 32)
            + 0.25 * above(yellowness, 3, 30)
            + 0.15 * between(saturation, 20, 150)
        )
    }

    soil_type = max(scores, key=scores.get)
    confidence = round(float(scores[soil_type]), 3)
    if confidence < 0.25:
        soil_type = 'unknown'

    return {
        'soil_type': soil_type,
        'confidence': confidence,
        'scores': {key: round(float(value), 3) for key, value in scores.items()},
        'evidence': {
            'median_brightness': round(brightness, 1),
            'median_saturation': round(saturation, 1),
            'redness': round(redness, 1),
            'yellowness': round(yellowness, 1),
            'color_variation': round(color_variation, 1)
        },
        'classification_method': 'visual_heuristic',
        'limitation': 'A photo cannot reliably determine soil texture; confirm with a field texture or laboratory test.'
    }

SOIL_CROP_GUIDANCE = {
    'sandy': {
        'generally_suitable': [
            'Collard greens', 'Tomatoes', 'Melons', 'Squash', 'Strawberries',
            'Sugar beet', 'Lettuce', 'Peppers', 'Potatoes', 'Parsnips',
            'Carrots', 'Tulips', 'Tree mallow', 'Sun roses', 'Hibiscus',
            'Oregano', 'Rosemary', 'Lavender'
        ],
        'suitable_with_condition': {
            'condition': 'Reliable irrigation is important.',
            'plants': ['Maize', 'Millet', 'Barley']
        },
        'more_difficult': ['Broccoli', 'Cabbage', 'Peas', 'Beans'],
        'notes': [
            'Sandy soil drains quickly and may need more frequent irrigation and organic matter.',
            'Collard greens are included as suitable from your list; broccoli and cabbage are listed as more difficult.'
        ]
    },
    'clay': {
        'generally_suitable': [
            'Broccoli', 'Cauliflower', 'Kale', 'Peas', 'Potatoes', 'Cabbage',
            'Brussels sprouts', 'Leafy crops', 'Fruit trees', 'Perennials',
            'Ornamental plants', 'Aster', 'Helen’s flower', 'Flowering quince'
        ],
        'suitable_with_condition': None,
        'more_difficult': [
            'Parsnips', 'Carrots', 'Soft berries', 'Desert plants and other plants needing fast drainage'
        ],
        'notes': ['Clay soil can hold water; drainage and soil structure affect crop performance.']
    },
    'silty': {
        'generally_suitable': [
            'Most vegetables', 'Climbing plants', 'Perennials', 'Grasses',
            'Shrubs', 'Trees', 'Willow', 'Birch', 'Dogwood'
        ],
        'suitable_with_condition': None,
        'more_difficult': [
            'Parsnips', 'Carrots', 'Desert plants and other plants needing fast drainage'
        ],
        'notes': ['Protect silty soil from erosion and compaction.']
    },
    'chalky': {
        'generally_suitable': [
            'Spinach', 'Beets', 'Cabbage', 'Sweet corn', 'Lilac', 'Weigela',
            'Madonna lilies', 'Mock orange', 'California poppies', 'Wallflowers',
            'Akebia', 'Clematis', 'Grape vines', 'Ivy', 'Jasmine', 'Lonicera',
            'Virginia creeper', 'Trees', 'Bushes'
        ],
        'suitable_with_condition': None,
        'more_difficult': ['Blueberries', 'Raspberries', 'Tomatoes'],
        'notes': ['Chalky soil is often alkaline; check pH for crops that prefer acidic soil.']
    },
    'peaty': {
        'generally_suitable': [
            'Brassicas', 'Legumes', 'Salad greens', 'Root crops', 'Blueberries',
            'Other acid-loving berries', 'Witch hazel', 'Rhododendrons',
            'Lantern trees', 'Heather'
        ],
        'suitable_with_condition': None,
        'more_difficult': ['Peppers', 'Tomatoes'],
        'notes': ['Check drainage and acidity; peaty soils vary in water table and nutrient availability.']
    },
    'loamy': {
        'generally_suitable': [
            'Most vegetables', 'Root crops', 'Wheat', 'Cotton', 'Sugar cane',
            'Most fruits', 'Berries', 'Climbing plants', 'Roses', 'Irises',
            'Gladiolus', 'Lilies'
        ],
        'suitable_with_condition': None,
        'more_difficult': [
            'Tomatoes (from the seedling stage onward)', 'Green beans',
            'Brassicas, including late-growing cabbage', 'Cacti and other desert plants'
        ],
        'notes': [
            'This follows the supplied crop list; local cultivar, climate, drainage, and management still matter.'
        ]
    }
}

def get_soil_crop_guidance(soil_type):
    """Return user-supplied crop guidance for a recognized texture class."""
    normalized_type = str(soil_type).strip().lower()
    guidance = SOIL_CROP_GUIDANCE.get(normalized_type)
    if guidance is None:
        return {
            'soil_type': normalized_type or 'unknown',
            'generally_suitable': [],
            'suitable_with_condition': None,
            'more_difficult': [],
            'notes': ['Soil texture is unclassified; confirm the soil type before choosing crops.']
        }

    return {'soil_type': normalized_type, **guidance}

def get_fertility_level(soil_type, confidence):
    """
    Map soil type to fertility level
    """
    fertility_mapping = {
        'loam': ('High Fertility', confidence * 1.2),  # Boost loam confidence
        'clay': ('Medium Fertility', confidence),
        'sandy': ('Low Fertility', confidence * 0.8),  # Reduce sandy confidence
        'unknown': ('Unknown Fertility', confidence * 0.5)
    }
    
    return fertility_mapping.get(soil_type, ('Unknown Fertility', confidence))

def classify_soil_type(np_img, green_mask, texture_score):
    """
    Legacy function - use enhanced_soil_classification instead
    """
    soil_pixels = np_img[~green_mask]
    if soil_pixels.size == 0:
        return 'unknown'
    avg_color = np.mean(soil_pixels, axis=0)
    avg_r, avg_g, avg_b = avg_color
    # Texture thresholds (Laplacian variance)
    if texture_score is None:
        return 'unknown'
    # Sandy: bright, yellowish, low structure
    if avg_r > 150 and avg_g > 130 and avg_b > 100 and texture_score < 18:
        return 'sandy'
    # Clay: reddish or brown, high structure
    if ((avg_r > 120 and avg_g < 90 and avg_b < 90) or (avg_r > avg_g > avg_b and avg_r > 80 and avg_g > 50 and avg_b < 90)) and texture_score > 30:
        return 'clay'
    # Loam: moderate color, moderate structure
    if (100 < avg_r < 170 and 80 < avg_g < 140 and 60 < avg_b < 120) and 18 <= texture_score <= 30:
        return 'loam'
    return 'unknown'

def soil_texture_score(np_img, green_mask):
    """
    Legacy function - use advanced_texture_analysis instead
    """
    # Focus on non-green (soil) areas
    non_green_mask = ~green_mask
    soil_gray = cv2.cvtColor(np_img, cv2.COLOR_RGB2GRAY)[non_green_mask]
    # Use Laplacian variance as a texture/structure score
    if soil_gray.size == 0:
        return 0
    return float(cv2.Laplacian(soil_gray, cv2.CV_64F).var())

def classify_soil_color_and_structure(np_img, green_mask):
    """
    Legacy function - use enhanced_color_analysis instead
    """
    soil_pixels = np_img[~green_mask]
    avg_color = np.mean(soil_pixels, axis=0) if soil_pixels.size > 0 else [0,0,0]
    avg_r, avg_g, avg_b = avg_color
    # Color heuristics
    is_dark = avg_r < 110 and avg_g < 110 and avg_b < 110
    is_brown = avg_r > avg_g > avg_b and avg_r > 80 and avg_g > 50 and avg_b < 90
    is_reddish = avg_r > 120 and avg_g < 90 and avg_b < 90
    is_desert = avg_r > 150 and avg_g > 130 and avg_b > 100
    return {
        'is_dark': is_dark,
        'is_brown': is_brown,
        'is_reddish': is_reddish,
        'is_desert': is_desert,
        'avg_r': avg_r,
        'avg_g': avg_g,
        'avg_b': avg_b
    }

def multi_layer_soil_analysis(np_img, green_mask=None):
    """
    Perform comprehensive multi-layer soil analysis
    Integrates with existing single-layer analysis for backward compatibility
    """
    if not MULTI_LAYER_AVAILABLE:
        return {
            'error': 'Multi-layer analysis not available',
            'fallback_analysis': enhanced_soil_classification(
                enhanced_color_analysis(np_img, green_mask),
                advanced_texture_analysis(np_img, green_mask)
            )
        }
    
    try:
        analyzer = MultiLayerSoilAnalyzer()
        multi_layer_result = analyzer.detect_soil_layers(np_img, green_mask)
        
        # Integrate with existing analysis for compatibility
        color_features = enhanced_color_analysis(np_img, green_mask)
        texture_features = advanced_texture_analysis(np_img, green_mask)
        surface_analysis = enhanced_soil_classification(color_features, texture_features)
        
        # Combine results
        combined_result = {
            'multi_layer_analysis': multi_layer_result,
            'surface_analysis': surface_analysis,
            'integration_confidence': calculate_integration_confidence(multi_layer_result, surface_analysis),
            'analysis_mode': 'multi_layer_enhanced'
        }
        
        # Add layer-specific fertility recommendations
        if 'layers' in multi_layer_result:
            combined_result['layer_recommendations'] = generate_layer_recommendations(multi_layer_result['layers'])
        
        return combined_result
        
    except Exception as e:
        print(f"Multi-layer analysis failed: {e}")
        return {
            'error': f'Multi-layer analysis failed: {str(e)}',
            'fallback_analysis': enhanced_soil_classification(
                enhanced_color_analysis(np_img, green_mask),
                advanced_texture_analysis(np_img, green_mask)
            )
        }

def calculate_integration_confidence(multi_layer_result, surface_analysis):
    """
    Calculate confidence in the integrated analysis
    """
    if 'error' in multi_layer_result:
        return surface_analysis.get('confidence', 0.5)
    
    layer_confidence = multi_layer_result.get('layer_confidence', 0.5)
    surface_confidence = surface_analysis.get('confidence', 0.5)
    
    # Weight the confidence scores
    # Give more weight to multi-layer if multiple layers detected
    num_layers = multi_layer_result.get('num_layers', 1)
    layer_weight = min(0.7, 0.3 + (num_layers * 0.1))  # Max 70% weight for layers
    surface_weight = 1.0 - layer_weight
    
    integrated_confidence = (layer_confidence * layer_weight) + (surface_confidence * surface_weight)
    return min(0.95, max(0.1, integrated_confidence))

def generate_layer_recommendations(layers):
    """
    Generate comprehensive recommendations based on all detected layers
    """
    recommendations = {
        'overall_strategy': '',
        'layer_specific': [],
        'priority_actions': [],
        'long_term_management': []
    }
    
    if not layers:
        return recommendations
    
    # Analyze layer sequence and properties
    fertile_layers = [l for l in layers if l.get('fertility_score', 0) > 0.6]
    problematic_layers = [l for l in layers if l.get('fertility_score', 0) < 0.3]
    
    # Overall strategy based on layer profile
    if len(fertile_layers) >= len(layers) / 2:
        recommendations['overall_strategy'] = 'maintain_fertility'
    elif len(problematic_layers) >= len(layers) / 2:
        recommendations['overall_strategy'] = 'major_improvement_needed'
    else:
        recommendations['overall_strategy'] = 'targeted_improvement'
    
    # Layer-specific recommendations
    for layer in layers:
        layer_recs = layer.get('recommendations', [])
        layer_info = {
            'layer_type': layer.get('type', 'unknown'),
            'depth_range': f"{layer.get('start_y', 0)}-{layer.get('end_y', 0)}px",
            'fertility_level': layer.get('fertility_level', 'Unknown'),
            'recommendations': layer_recs
        }
        recommendations['layer_specific'].append(layer_info)
        
        # Add to priority actions if high priority
        for rec in layer_recs:
            if any(keyword in rec.lower() for keyword in ['add', 'improve', 'protect', 'avoid']):
                if rec not in recommendations['priority_actions']:
                    recommendations['priority_actions'].append(rec)
    
    # Long-term management based on layer sequence
    top_layer = layers[0] if layers else None
    if top_layer and top_layer.get('type') == 'organic_layer':
        recommendations['long_term_management'].append('Conserve top organic layer through minimum tillage')
    
    if any(layer.get('type') == 'clay_layer' for layer in layers):
        recommendations['long_term_management'].append('Implement practices to improve clay structure over time')
    
    if any(layer.get('type') == 'sandy_layer' for layer in layers):
        recommendations['long_term_management'].append('Focus on building organic matter in sandy layers')
    
    return recommendations

def get_comprehensive_fertility_assessment(multi_layer_result):
    """
    Get comprehensive fertility assessment across all layers
    """
    if 'layers' not in multi_layer_result:
        return {'overall_fertility': 'unknown', 'assessment': 'insufficient_data'}
    
    layers = multi_layer_result['layers']
    if not layers:
        return {'overall_fertility': 'unknown', 'assessment': 'no_layers_detected'}
    
    # Calculate weighted fertility across layers
    total_thickness = sum(layer.get('thickness_pixels', 1) for layer in layers)
    weighted_fertility = 0.0
    
    for layer in layers:
        thickness = layer.get('thickness_pixels', 1)
        fertility = layer.get('fertility_score', 0.5)
        weight = thickness / total_thickness
        weighted_fertility += fertility * weight
    
    # Determine overall fertility level
    if weighted_fertility > 0.8:
        overall_level = 'Very High'
        assessment = 'Excellent soil fertility across most layers'
    elif weighted_fertility > 0.6:
        overall_level = 'High'
        assessment = 'Good soil fertility with room for improvement'
    elif weighted_fertility > 0.4:
        overall_level = 'Medium'
        assessment = 'Moderate fertility requiring targeted improvements'
    elif weighted_fertility > 0.2:
        overall_level = 'Low'
        assessment = 'Poor fertility requiring significant improvement'
    else:
        overall_level = 'Very Low'
        assessment = 'Very poor fertility requiring comprehensive remediation'
    
    return {
        'overall_fertility': overall_level,
        'weighted_score': weighted_fertility,
        'assessment': assessment,
        'layer_distribution': {layer.get('type', 'unknown'): layer.get('fertility_score', 0) for layer in layers}
    }
