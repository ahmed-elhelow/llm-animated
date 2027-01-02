FROM mcr.microsoft.com/azure-functions/python:4-python3.13
COPY requirements.txt /
# The packages go beside the app. Installed for the whole system, two copies of grpc meet, and Python crashes
RUN pip install --target=/home/site/wwwroot/.python_packages/lib/site-packages -r /requirements.txt
COPY function_app.py host.json /home/site/wwwroot/
