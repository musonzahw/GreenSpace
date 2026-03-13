
import * as tf from '@tensorflow/tfjs';
import '@tensorflow/tfjs-react-native';

let model: tf.GraphModel | null = null;

// Loads a pre-trained model from a given URL or local path
export async function loadModel(modelUrl: string) {
  if (!model) {
    model = await tf.loadGraphModel(modelUrl);
  }
  return model;
}

// Preprocesses an image for the model (resize, normalize, etc.)
export async function preprocessImage(imageData: any, targetSize = [224, 224]) {
  // imageData: can be a tensor, base64, or image element depending on platform
  // For React Native, use tf.decodeJpeg or tf.browser.fromPixels as needed
  let tensor = tf.browser.fromPixels(imageData)
    .resizeNearestNeighbor(targetSize)
    .toFloat()
    .div(tf.scalar(255.0))
    .expandDims();
  return tensor;
}

// Predicts fertility from an image
export async function predictFertility(imageData: any, modelUrl: string) {
  await tf.ready();
  const loadedModel = await loadModel(modelUrl);
  const inputTensor = await preprocessImage(imageData);
  const prediction = loadedModel.predict(inputTensor) as tf.Tensor;
  const result = prediction.dataSync();
  return result; // You may want to map this to a label or score
}
