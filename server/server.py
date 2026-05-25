from flask import Flask
import requests

app = Flask(__name__)

def isProductive(url):
    response = requests.get(url)
    if (response.text == True):
        return productiveDay()
    else:
        return lazyDay()

def productiveDay():
    return None

def lazyDay():
    return None