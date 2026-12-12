import urllib.request

# URL for the OpenCV Haar Cascade for full body detection
url = 'https://github.com/opencv/opencv/raw/master/data/haarcascades/haarcascade_fullbody.xml'
output_path = 'haarcascade_fullbody.xml'

print('Downloading Haar Cascade model...')
urllib.request.urlretrieve(url, output_path)
print('Download complete: haarcascade_fullbody.xml')
