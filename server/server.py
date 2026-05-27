from flask import Flask, request
import requests
from datetime import datetime
import time
from flask_cors import CORS

app = Flask(__name__)
CORS(app)

schedule = []
@app.route('/s', methods=['POST'])
def isProductive():
    response = request.get_json()
    print(response.get("continued"))
    if (response.get("continued") == True):
        productiveDay()
    else:
        lazyDay()
    
    return response

@app.route('/productive', methods=['POST'])
def productiveDay():
    smth = request.get_json()
    name = smth.get("continued")
    print(name)
    return smth

def lazyDay():
    return None

if __name__ == "__main__":
    app.run(host="0.0.0.0", port=8080)