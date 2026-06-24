import urllib.request

models = [
    ('haarcascade_upperbody.xml', 'https://github.com/opencv/opencv/raw/master/data/haarcascades/haarcascade_upperbody.xml'),
    ('haarcascade_frontalface_default.xml', 'https://github.com/opencv/opencv/raw/master/data/haarcascades/haarcascade_frontalface_default.xml'),
]

for filename, url in models:
    print(f'Downloading {filename}...')
    urllib.request.urlretrieve(url, filename)
    print(f'Download complete: {filename}')
print('All models downloaded.')
