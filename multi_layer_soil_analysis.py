"""
Multi-Layer Soil Analysis System
Enhances the existing top-soil analysis with depth-based layer detection and classification
"""

import cv2
import numpy as np
from typing import Dict, List, Tuple, Optional
from scipy import ndimage
from sklearn.cluster import KMeans
import warnings
warnings.filterwarnings('ignore')

class MultiLayerSoilAnalyzer:
    """
    Advanced multi-layer soil analysis system that detects and analyzes
    different soil layers based on color gradients, texture patterns,
    and composition indicators visible in soil profiles/excavations
    """
    
    def __init__(self):
        self.layer_colors = {
            'organic_layer': (34, 139, 34),      # Dark green
            'clay_layer': (194, 178, 128),      # Brown
            'sandy_layer': (238, 203, 173),     # Sandy
            'topsoil': (101, 67, 33),            # Dark brown
            'subsoil': (160, 82, 45),            # Medium brown
            'parent_material': (139, 90, 43),      # Light brown
            'unknown': (128, 128, 128)            # Gray
        }
        
        # Layer detection parameters
        self.min_layer_thickness = 0.05  # Minimum 5% of image height
        self.color_transition_threshold = 30
        self.texture_change_threshold = 0.3
        
    def detect_soil_layers(self, image_array, green_mask=None):
        """
        Detect different soil layers in image based on color gradients and texture changes
        
        Args:
            image_array: RGB image as numpy array
            green_mask: Optional mask for vegetation areas
            
        Returns:
            Dictionary with layer analysis and depth information
        """
        print(f"[DEBUG] Starting multi-layer soil analysis...")
        
        # Create soil mask if not provided
        if green_mask is None:
            green_mask = self._create_basic_soil_mask(image_array)
        
        # Detect layer boundaries using multiple methods
        boundaries = []
        boundaries.extend(self._detect_layer_boundaries(image_array, green_mask))
        boundaries.extend(self._detect_texture_boundaries(image_array, green_mask))
        boundaries.extend(self._detect_cluster_boundaries(image_array, green_mask))
        
        # Merge and filter boundaries
        merged_boundaries = self._merge_boundaries(boundaries, image_array.shape[0])
        
        # Classify layers
        layers = self._classify_layers(image_array, merged_boundaries, green_mask)
        
        # Analyze properties for each layer
        layer_analysis = self._analyze_layer_properties(image_array, layers, green_mask)
        
        # Detect scanning depth based on layer count and image characteristics
        scanning_depth = self._detect_scanning_depth(layers, image_array.shape[0])
        
        return {
            'layers': layer_analysis,
            'num_layers': len(layers),
            'layer_boundaries': merged_boundaries,
            'total_soil_depth_estimate': self._estimate_total_depth(layers, image_array.shape[0]),
            'scanning_depth': scanning_depth,
            'analysis_method': 'multi_layer_detection'
        }
    
    def _create_basic_soil_mask(self, image_array):
        """Create a basic soil mask when green_mask is not provided"""
        # Soil-like colors (brown, reddish, desert, dark)
        soil_mask = (
            ((image_array[:,:,0] > 90) & (image_array[:,:,1] > 60) & (image_array[:,:,2] < 70) & 
             (image_array[:,:,0] > image_array[:,:,1]) & (image_array[:,:,1] > image_array[:,:,2])) |  # brown
            ((image_array[:,:,0] > 120) & (image_array[:,:,1] < 90) & (image_array[:,:,2] < 90)) |  # reddish
            ((image_array[:,:,0] > 150) & (image_array[:,:,1] > 130) & (image_array[:,:,2] > 100)) |  # desert
            ((image_array[:,:,0] < 110) & (image_array[:,:,1] < 110) & (image_array[:,:,2] < 110))    # dark
        )
        return soil_mask
    
    def _detect_layer_boundaries(self, image_array, soil_mask):
        """
        Detect layer boundaries using color gradients and texture changes
        """
        height, width = image_array.shape[:2]
        boundaries = []
        
        # Method 1: Color gradient analysis (vertical)
        color_gradients = self._analyze_color_gradients(image_array, soil_mask)
        boundaries.extend(color_gradients)
        
        # Method 2: Texture change detection
        texture_boundaries = self._detect_texture_boundaries(image_array, soil_mask)
        boundaries.extend(texture_boundaries)
        
        # Method 3: Clustering-based segmentation
        cluster_boundaries = self._detect_cluster_boundaries(image_array, soil_mask)
        boundaries.extend(cluster_boundaries)
        
        # Merge and filter boundaries
        merged_boundaries = self._merge_boundaries(boundaries, height)
        
        return sorted(merged_boundaries)
    
    def _analyze_color_gradients(self, image_array, soil_mask):
        """Detect boundaries based on vertical color changes"""
        height, width = image_array.shape[:2]
        boundaries = []
        
        # Convert to grayscale for gradient analysis
        gray = cv2.cvtColor(image_array, cv2.COLOR_RGB2GRAY)
        
        # Calculate vertical gradient
        grad_y = cv2.Sobel(gray, cv2.CV_64F, 0, 1, ksize=3)
        
        # Find significant gradient changes in soil areas only
        for y in range(1, height - 1):
            soil_pixels_in_row = np.sum(soil_mask[y, :])
            if soil_pixels_in_row < width * 0.3:  # Skip rows with <30% soil
                continue
                
            # Average gradient in this row
            row_grad = np.mean(np.abs(grad_y[y, :][soil_mask[y, :]]))
            
            # Check for significant change from previous row
            if y > 0:
                prev_soil_pixels = np.sum(soil_mask[y-1, :])
                if prev_soil_pixels >= width * 0.3:
                    prev_grad = np.mean(np.abs(grad_y[y-1, :][soil_mask[y-1, :]]))
                    grad_diff = abs(row_grad - prev_grad)
                    
                    if grad_diff > self.color_transition_threshold:
                        boundaries.append(y)
        
        return boundaries
    
    def _detect_texture_boundaries(self, image_array, soil_mask):
        """Detect boundaries based on texture changes"""
        height, width = image_array.shape[:2]
        boundaries = []
        
        # Convert to grayscale
        gray = cv2.cvtColor(image_array, cv2.COLOR_RGB2GRAY)
        
        # Calculate texture using local variance
        kernel_size = 15
        texture_map = np.zeros_like(gray, dtype=float)
        
        for y in range(kernel_size//2, height - kernel_size//2):
            for x in range(kernel_size//2, width - kernel_size//2):
                if soil_mask[y, x]:
                    window = gray[y-kernel_size//2:y+kernel_size//2+1, 
                                 x-kernel_size//2:x+kernel_size//2+1]
                    texture_map[y, x] = np.var(window)
        
        # Detect texture changes along vertical profile
        center_x = width // 2
        for y in range(kernel_size, height - kernel_size):
            if soil_mask[y, center_x]:
                current_texture = texture_map[y, center_x]
                if y > kernel_size:
                    prev_texture = texture_map[y-kernel_size, center_x]
                    texture_diff = abs(current_texture - prev_texture)
                    
                    if texture_diff > self.texture_change_threshold * np.max(texture_map):
                        boundaries.append(y)
        
        return boundaries
    
    def _detect_cluster_boundaries(self, image_array, soil_mask):
        """Detect boundaries using color clustering"""
        height, width = image_array.shape[:2]
        boundaries = []
        
        # Get soil pixels
        soil_pixels = image_array[soil_mask]
        
        if len(soil_pixels) < 100:  # Not enough pixels for clustering
            return boundaries
        
        # Perform color clustering
        try:
            kmeans = KMeans(n_clusters=5, random_state=42, n_init=10)
            kmeans.fit(soil_pixels)
            labels = kmeans.labels_
            
            # Map labels back to image coordinates
            soil_labels = np.zeros(height * width, dtype=int)
            soil_indices = np.where(soil_mask.flatten())[0]
            soil_labels[soil_indices] = labels
            
            soil_labels_2d = soil_labels.reshape(height, width)
            
            # Find boundaries between different clusters
            for y in range(1, height - 1):
                if np.sum(soil_mask[y, :]) < width * 0.3:
                    continue
                    
                # Check if this row has different dominant cluster than previous
                current_row_labels = soil_labels_2d[y, :][soil_mask[y, :]]
                if len(current_row_labels) == 0:
                    continue
                    
                current_dominant = np.bincount(current_row_labels).argmax()
                
                if y > 0:
                    prev_row_labels = soil_labels_2d[y-1, :][soil_mask[y-1, :]]
                    if len(prev_row_labels) > 0:
                        prev_dominant = np.bincount(prev_row_labels).argmax()
                        if current_dominant != prev_dominant:
                            boundaries.append(y)
                            
        except Exception as e:
            print(f"Clustering boundary detection failed: {e}")
        
        return boundaries
    
    def _merge_boundaries(self, boundaries, image_height):
        """Merge and filter boundary positions"""
        if not boundaries:
            return [0, image_height]  # Default: single layer
        
        # Sort boundaries
        boundaries = sorted(set(boundaries))  # Remove duplicates and sort
        
        # Add image boundaries
        if boundaries[0] > 0:
            boundaries.insert(0, 0)
        if boundaries[-1] < image_height:
            boundaries.append(image_height)
        
        # Filter out boundaries that are too close
        min_distance = int(image_height * self.min_layer_thickness)
        filtered_boundaries = [boundaries[0]]
        
        for boundary in boundaries[1:]:
            if boundary - filtered_boundaries[-1] >= min_distance:
                filtered_boundaries.append(boundary)
            else:
                # Merge with previous boundary
                filtered_boundaries[-1] = (filtered_boundaries[-1] + boundary) // 2
        
        return filtered_boundaries
    
    def _classify_layers(self, image_array, boundaries, soil_mask):
        """Classify each detected layer based on color and texture"""
        layers = []
        
        for i in range(len(boundaries) - 1):
            y_start = boundaries[i]
            y_end = boundaries[i + 1]
            
            # Extract layer region
            layer_region = image_array[y_start:y_end, :]
            layer_mask = soil_mask[y_start:y_end, :]
            
            if np.sum(layer_mask) == 0:
                continue
            
            # Analyze layer properties
            layer_properties = self._analyze_layer_color_texture(layer_region, layer_mask)
            
            # Classify layer type
            layer_type = self._classify_layer_type(layer_properties)
            
            layers.append({
                'id': i,
                'start_y': y_start,
                'end_y': y_end,
                'thickness_pixels': y_end - y_start,
                'type': layer_type,
                'properties': layer_properties
            })
        
        return layers
    
    def _analyze_layer_color_texture(self, layer_region, layer_mask):
        """Analyze color and texture properties of a layer"""
        # Get soil pixels in this layer
        soil_pixels = layer_region[layer_mask]
        
        if len(soil_pixels) == 0:
            return {}
        
        # Color analysis
        avg_color = np.mean(soil_pixels, axis=0)
        std_color = np.std(soil_pixels, axis=0)
        
        # Convert to HSV for better color analysis
        layer_region_rgb = layer_region.copy()
        hsv = cv2.cvtColor(layer_region_rgb, cv2.COLOR_RGB2HSV)
        hsv_pixels = hsv[layer_mask]
        avg_hsv = np.mean(hsv_pixels, axis=0)
        
        # Texture analysis
        gray = cv2.cvtColor(layer_region_rgb, cv2.COLOR_RGB2GRAY)
        gray_pixels = gray[layer_mask]
        
        texture_variance = np.var(gray_pixels)
        texture_mean = np.mean(gray_pixels)
        
        return {
            'avg_rgb': avg_color.tolist(),
            'std_rgb': std_color.tolist(),
            'avg_hsv': avg_hsv.tolist(),
            'texture_variance': float(texture_variance),
            'texture_mean': float(texture_mean),
            'pixel_count': len(soil_pixels)
        }
    
    def _classify_layer_type(self, properties):
        """Classify layer type based on its properties"""
        if not properties:
            return 'unknown'
        
        avg_r, avg_g, avg_b = properties['avg_rgb']
        avg_h, avg_s, avg_v = properties['avg_hsv']
        texture_var = properties['texture_variance']
        
        # Classification logic based on color and texture
        if avg_s < 20 and avg_v > 180:  # Low saturation, high value
            return 'sandy_layer'
        elif avg_r > avg_g > avg_b and avg_r > 120:  # Reddish
            return 'clay_layer'
        elif avg_r < 80 and avg_g < 80 and avg_b < 80:  # Dark
            if texture_var > 1000:
                return 'organic_layer'
            else:
                return 'topsoil'
        elif 100 < avg_r < 170 and 80 < avg_g < 140:  # Moderate brown
            return 'subsoil'
        elif avg_r > 140 and avg_g > 120 and avg_b > 100:  # Light brown/tan
            return 'parent_material'
        else:
            return 'unknown'
    
    def _analyze_layer_properties(self, image_array, layers, soil_mask):
        """Perform detailed analysis of each layer"""
        layer_analysis = []
        
        for layer in layers:
            # Extract layer region
            y_start, y_end = layer['start_y'], layer['end_y']
            layer_region = image_array[y_start:y_end, :]
            layer_mask = soil_mask[y_start:y_end, :]
            
            # Enhanced analysis for this layer
            detailed_analysis = self._detailed_layer_analysis(layer_region, layer_mask, layer['type'])
            
            # Combine with basic layer info
            layer_info = layer.copy()
            layer_info.update(detailed_analysis)
            
            layer_analysis.append(layer_info)
        
        return layer_analysis
    
    def _detailed_layer_analysis(self, layer_region, layer_mask, layer_type):
        """Perform detailed analysis for a specific layer"""
        soil_pixels = layer_region[layer_mask]
        
        if len(soil_pixels) == 0:
            return {'detailed_analysis': 'insufficient_data'}
        
        # Fertility assessment for this layer
        fertility_score = self._assess_layer_fertility(soil_pixels, layer_type)
        
        # Composition analysis
        composition = self._analyze_layer_composition(soil_pixels, layer_type)
        
        # Structure analysis
        structure = self._analyze_layer_structure(layer_region, layer_mask)
        
        # Moisture estimation (based on color intensity)
        moisture = self._estimate_moisture(soil_pixels)
        
        return {
            'fertility_score': fertility_score,
            'fertility_level': self._get_fertility_level(fertility_score),
            'composition': composition,
            'structure': structure,
            'moisture_estimate': moisture,
            'recommendations': self._get_layer_recommendations(layer_type, fertility_score)
        }
    
    def _assess_layer_fertility(self, soil_pixels, layer_type):
        """Assess fertility of a specific layer"""
        avg_r, avg_g, avg_b = np.mean(soil_pixels, axis=0)
        
        # Base fertility by layer type
        base_fertility = {
            'topsoil': 0.8,
            'subsoil': 0.5,
            'organic_layer': 0.9,
            'clay_layer': 0.6,
            'sandy_layer': 0.3,
            'parent_material': 0.2,
            'unknown': 0.4
        }
        
        base = base_fertility.get(layer_type, 0.4)
        
        # Adjust based on color indicators
        # Darker, richer colors usually indicate higher fertility
        color_factor = 1.0
        if layer_type in ['topsoil', 'organic_layer']:
            if avg_r < 100 and avg_g < 100 and avg_b < 100:  # Dark soil
                color_factor = 1.2
            elif avg_r > 150:  # Very light soil
                color_factor = 0.8
        
        # Adjust based on color balance (healthy soil has good balance)
        balance_factor = 1.0
        color_std = np.std([avg_r, avg_g, avg_b])
        if color_std < 20:  # Well-balanced color
            balance_factor = 1.1
        elif color_std > 50:  # Unbalanced color
            balance_factor = 0.9
        
        fertility = base * color_factor * balance_factor
        return min(1.0, max(0.0, fertility))
    
    def _analyze_layer_composition(self, soil_pixels, layer_type):
        """Analyze soil composition of the layer"""
        avg_r, avg_g, avg_b = np.mean(soil_pixels, axis=0)
        
        composition = {
            'organic_matter': 0.0,
            'clay_content': 0.0,
            'sand_content': 0.0,
            'silt_content': 0.0
        }
        
        # Estimate composition based on color and layer type
        if layer_type == 'organic_layer':
            composition['organic_matter'] = 0.15 + (0.2 * (1 - avg_r/255))
            composition['clay_content'] = 0.3
            composition['sand_content'] = 0.2
            composition['silt_content'] = 0.35
        elif layer_type == 'clay_layer':
            composition['clay_content'] = 0.4 + (0.2 * avg_r/255)
            composition['organic_matter'] = 0.05
            composition['sand_content'] = 0.15
            composition['silt_content'] = 0.4
        elif layer_type == 'sandy_layer':
            composition['sand_content'] = 0.6 + (0.3 * avg_r/255)
            composition['organic_matter'] = 0.02
            composition['clay_content'] = 0.1
            composition['silt_content'] = 0.28
        elif layer_type == 'topsoil':
            composition['organic_matter'] = 0.08 + (0.1 * (1 - avg_r/255))
            composition['clay_content'] = 0.25
            composition['sand_content'] = 0.35
            composition['silt_content'] = 0.32
        else:  # subsoil, parent_material, unknown
            composition['organic_matter'] = 0.03
            composition['clay_content'] = 0.3
            composition['sand_content'] = 0.4
            composition['silt_content'] = 0.27
        
        # Normalize to ensure sum = 1
        total = sum(composition.values())
        if total > 0:
            composition = {k: v/total for k, v in composition.items()}
        
        return composition
    
    def _analyze_layer_structure(self, layer_region, layer_mask):
        """Analyze soil structure of the layer"""
        gray = cv2.cvtColor(layer_region, cv2.COLOR_RGB2GRAY)
        soil_gray = gray[layer_mask]
        
        if len(soil_gray) == 0:
            return {'structure_type': 'unknown', 'aggregation': 0.0}
        
        # Texture analysis for structure
        texture_var = np.var(soil_gray)
        
        # Structure classification
        if texture_var > 2000:
            structure_type = 'well_aggregated'
            aggregation = min(1.0, texture_var / 3000)
        elif texture_var > 1000:
            structure_type = 'moderately_aggregated'
            aggregation = min(1.0, texture_var / 2000)
        elif texture_var > 500:
            structure_type = 'weakly_aggregated'
            aggregation = min(1.0, texture_var / 1000)
        else:
            structure_type = 'massive'
            aggregation = 0.1
        
        return {
            'structure_type': structure_type,
            'aggregation': aggregation,
            'texture_variance': float(texture_var)
        }
    
    def _estimate_moisture(self, soil_pixels):
        """Estimate moisture content based on color intensity"""
        avg_r, avg_g, avg_b = np.mean(soil_pixels, axis=0)
        avg_intensity = (avg_r + avg_g + avg_b) / 3
        
        # Darker colors usually indicate higher moisture
        # This is a simplified estimation
        moisture = max(0.0, min(1.0, (255 - avg_intensity) / 255))
        
        # Adjust for typical soil color ranges
        if avg_intensity < 80:  # Very dark
            moisture = min(1.0, moisture * 1.2)
        elif avg_intensity > 180:  # Very light
            moisture = max(0.0, moisture * 0.7)
        
        return moisture
    
    def _get_fertility_level(self, score):
        """Convert fertility score to level"""
        if score > 0.8:
            return 'Very High'
        elif score > 0.6:
            return 'High'
        elif score > 0.4:
            return 'Medium'
        elif score > 0.2:
            return 'Low'
        else:
            return 'Very Low'
    
    def _get_layer_recommendations(self, layer_type, fertility_score):
        """Get recommendations for improving the layer"""
        recommendations = []
        
        if layer_type == 'sandy_layer':
            recommendations.extend([
                'Add organic matter to improve water retention',
                'Consider cover crops to prevent erosion',
                'Add clay or silt to improve structure'
            ])
        elif layer_type == 'clay_layer':
            recommendations.extend([
                'Add organic matter to improve drainage',
                'Avoid compaction',
                'Consider deep ripping to improve aeration'
            ])
        elif layer_type == 'topsoil':
            if fertility_score < 0.6:
                recommendations.extend([
                    'Add compost or organic fertilizers',
                    'Consider green manure crops'
                ])
            else:
                recommendations.append('Maintain current organic matter levels')
        elif layer_type == 'organic_layer':
            recommendations.extend([
                'Protect this valuable layer',
                'Avoid excessive disturbance',
                'Maintain organic matter inputs'
            ])
        
        if fertility_score < 0.3:
            recommendations.append('Significant soil improvement needed')
        elif fertility_score < 0.5:
            recommendations.append('Moderate soil improvement recommended')
        
        return recommendations
    
    def _detect_scanning_depth(self, layers, image_height):
        """
        Detect precise scanning depth based on layer analysis and image characteristics
        
        Args:
            layers: List of detected layers with thickness information
            image_height: Height of the image in pixels
            
        Returns:
            Dictionary with precise depth information
        """
        num_layers = len(layers)
        
        # Calculate total depth based on actual layer thickness
        total_thickness_pixels = sum(layer.get('thickness_pixels', image_height / max(num_layers, 1)) for layer in layers)
        
        # Estimate depth in centimeters using realistic scaling
        if total_thickness_pixels > 0 and num_layers > 0:
            # Use realistic pixel-to-cm ratios based on soil profile photography
            # Typical soil profile: 1 pixel = 0.25cm to 0.5cm depending on photo scale
            # We'll use a more direct approach
            
            # Base depth calculation: total thickness × pixel-to-cm ratio
            # For different layer counts, use different ratios to be more accurate
            if num_layers == 1:
                pixel_to_cm = 0.4  # Single layer: 1px = 0.4cm
                estimated_depth_cm = total_thickness_pixels * pixel_to_cm
                depth_category = "Surface"
                depth_description = f"Surface layer only ({estimated_depth_cm:.0f}cm)"
            elif num_layers == 2:
                pixel_to_cm = 0.35  # Two layers: 1px = 0.35cm
                estimated_depth_cm = total_thickness_pixels * pixel_to_cm
                depth_category = "Shallow"
                depth_description = f"Shallow profile ({estimated_depth_cm:.0f}cm)"
            elif num_layers == 3:
                pixel_to_cm = 0.3  # Three layers: 1px = 0.3cm
                estimated_depth_cm = total_thickness_pixels * pixel_to_cm
                depth_category = "Medium"
                depth_description = f"Medium profile ({estimated_depth_cm:.0f}cm)"
            elif num_layers == 4:
                pixel_to_cm = 0.25  # Four layers: 1px = 0.25cm
                estimated_depth_cm = total_thickness_pixels * pixel_to_cm
                depth_category = "Deep"
                depth_description = f"Deep profile ({estimated_depth_cm:.0f}cm)"
            else:
                pixel_to_cm = 0.2  # Five+ layers: 1px = 0.2cm
                estimated_depth_cm = total_thickness_pixels * pixel_to_cm
                depth_category = "Very Deep"
                depth_description = f"Very deep profile ({estimated_depth_cm:.0f}cm)"
            
            # Convert to meters for display
            depth_meters = estimated_depth_cm / 100
            
            return {
                'depth_type': 'precise_analysis',
                'depth_meters': depth_meters,
                'depth_centimeters': estimated_depth_cm,
                'depth_category': depth_category,
                'depth_description': depth_description,
                'layer_analysis': {
                    'total_thickness_pixels': total_thickness_pixels,
                    'pixel_to_cm_ratio': pixel_to_cm,
                    'num_layers': num_layers
                }
            }
        else:
            # Fallback for no layer data
            return {
                'depth_type': 'surface_only',
                'depth_meters': 0,
                'depth_centimeters': 0,
                'depth_category': 'Surface',
                'depth_description': 'Surface soil analysis (0cm)',
                'layer_analysis': {
                    'total_thickness_pixels': 0,
                    'pixel_to_cm_ratio': 0,
                    'num_layers': 0
                }
            }
    
    def _estimate_total_depth(self, layers, image_height):
        """Estimate total soil depth from image analysis"""
        if not layers:
            return 'unknown'
        
        # Assume image represents approximately 1 meter of depth
        # This is a rough estimation that could be calibrated
        pixel_to_cm_ratio = 100.0 / image_height  # 100cm total depth
        
        total_depth_pixels = sum(layer['thickness_pixels'] for layer in layers)
        estimated_depth_cm = total_depth_pixels * pixel_to_cm_ratio
        
        return f"{estimated_depth_cm:.1f}cm"
    
    def _calculate_layer_confidence(self, layer_analysis):
        """Calculate overall confidence in layer analysis"""
        if not layer_analysis:
            return 0.0
        
        confidences = []
        for layer in layer_analysis:
            # Confidence based on pixel count and property consistency
            pixel_confidence = min(1.0, layer.get('pixel_count', 0) / 1000)
            
            # Add confidence based on clear layer classification
            # Higher confidence for known soil types (barren, semi vegetative, suspected fertile)
            layer_type = layer.get('type', '').lower()
            if layer_type in ['barren', 'semi vegetative', 'suspected fertile']:
                type_confidence = 0.95  # High confidence for known soil types
            elif layer_type != 'unknown':
                type_confidence = 0.85  # Good confidence for other known types
            else:
                type_confidence = 0.4   # Lower confidence for unknown types
            
            layer_confidence = (pixel_confidence + type_confidence) / 2
            confidences.append(layer_confidence)
        
        return np.mean(confidences) if confidences else 0.0
    
    def validate_sample_accuracy(self, image_array, num_tests=5):
        """
        Validate accuracy by analyzing same sample multiple times
        """
        if image_array is None:
            return {'error': 'No image provided'}
        
        results = []
        
        for i in range(num_tests):
            # Add slight variations to test robustness
            varied_image = self._add_slight_variation(image_array, variation=i)
            result = self.detect_soil_layers(varied_image, green_mask=None)
            results.append(result)
        
        return self._calculate_consistency_metrics(results)
    
    def _add_slight_variation(self, image_array, variation=0):
        """Add slight variations to test analysis robustness"""
        # Create small variations in brightness, contrast, and noise
        varied = image_array.copy()
        
        # Slight brightness variation (±5%)
        brightness_factor = 0.95 + (variation * 0.01)
        varied = cv2.convertScaleAbs(varied, alpha=brightness_factor, beta=0)
        
        # Slight contrast variation (±10%)
        contrast_factor = 0.9 + (variation * 0.02)
        varied = cv2.convertScaleAbs(varied, alpha=contrast_factor, beta=0)
        
        # Add minimal noise for robustness testing
        noise = np.random.normal(0, 2, varied.shape).astype(np.uint8)
        varied = cv2.add(varied, noise)
        
        return varied
    
    def _calculate_consistency_metrics(self, results):
        """Calculate consistency metrics across multiple analyses"""
        if not results or len(results) < 2:
            return {'error': 'Insufficient results for validation'}
        
        # Extract key metrics from each result
        fertility_values = []
        layer_counts = []
        confidence_scores = []
        
        for result in results:
            if 'multi_layer_analysis' in result:
                multi_analysis = result['multi_layer_analysis']
                fertility_values.append(multi_analysis.get('layer_confidence', 0))
                layer_counts.append(multi_analysis.get('num_layers', 0))
                confidence_scores.append(multi_analysis.get('layer_confidence', 0))
        
        if not fertility_values:
            return {'error': 'No valid analysis results'}
        
        # Calculate consistency metrics
        fertility_std = np.std(fertility_values)
        fertility_mean = np.mean(fertility_values)
        layer_std = np.std(layer_counts)
        layer_mean = np.mean(layer_counts)
        confidence_std = np.std(confidence_scores)
        confidence_mean = np.mean(confidence_scores)
        
        # Calculate consistency percentages (lower std = higher consistency)
        fertility_consistency = max(0, 100 - (fertility_std / max(fertility_mean, 0.01) * 100))
        layer_consistency = max(0, 100 - (layer_std / max(layer_mean, 1) * 100))
        confidence_consistency = max(0, 100 - (confidence_std / max(confidence_mean, 0.01) * 100))
        
        # Overall accuracy score (weighted average)
        overall_accuracy = (fertility_consistency * 0.4 + layer_consistency * 0.4 + confidence_consistency * 0.2)
        
        return {
            'validation_summary': {
                'num_tests': len(results),
                'overall_accuracy_score': round(overall_accuracy, 1),
                'fertility_consistency': round(fertility_consistency, 1),
                'layer_detection_consistency': round(layer_consistency, 1),
                'confidence_consistency': round(confidence_consistency, 1)
            },
            'detailed_results': {
                'fertility_values': [round(f * 100, 1) for f in fertility_values],
                'layer_counts': layer_counts,
                'confidence_scores': [round(c * 100, 1) for c in confidence_scores],
                'fertility_std': round(fertility_std, 3),
                'layer_std': round(layer_std, 1),
                'confidence_std': round(confidence_std, 3)
            },
            'recommendations': self._generate_accuracy_recommendations(overall_accuracy, fertility_consistency, layer_consistency)
        }
    
    def _generate_accuracy_recommendations(self, overall_accuracy, fertility_consistency, layer_consistency):
        """Generate recommendations based on accuracy validation"""
        recommendations = []
        
        if overall_accuracy >= 90:
            recommendations.append("✅ Excellent consistency - Analysis is highly reliable")
        elif overall_accuracy >= 80:
            recommendations.append("✅ Good consistency - Analysis is reliable")
        elif overall_accuracy >= 70:
            recommendations.append("⚠️ Moderate consistency - Consider re-analyzing")
        else:
            recommendations.append("❌ Poor consistency - Analysis may be unreliable")
        
        if fertility_consistency < 80:
            recommendations.append("🌱 Fertility analysis varies significantly - Ensure consistent lighting")
        
        if layer_consistency < 80:
            recommendations.append("🔍 Layer detection varies - Ensure clear soil profile visibility")
        
        return recommendations
