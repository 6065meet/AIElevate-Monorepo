#!/bin/bash

# Update the package listing:
apt-get update

# Security updates:
apt-get -y upgrade

# Common packages
apt-get install -y --no-install-recommends \
    software-properties-common \
    apt-transport-https \
    ca-certificates \
    wget \
    curl \
    jq \
    git \
    iputils-ping \
    unzip \
    libcurl4 \
    libunwind8 \
    netcat \
    libssl1.0 \
    netbase \
    gss-ntlmssp \
    openssh-client \
    sudo

# kubectl
curl -LO https://dl.k8s.io/release/v1.34.1/bin/linux/amd64/kubectl
chmod +x ./kubectl
mv ./kubectl /usr/local/bin/kubectl

# Helm
curl -LO https://get.helm.sh/helm-v3.17.0-linux-amd64.tar.gz
tar xvf helm-v3.17.0-linux-amd64.tar.gz
mv linux-amd64/helm /usr/local/bin
rm helm*
rm -r linux-*

# Azure CLI
curl -LsS https://aka.ms/InstallAzureCLIDeb | bash
rm -rf /var/lib/apt/lists/*

# Ansible
apt-add-repository ppa:ansible/ansible -y
apt-get update
apt install python3-pip -y
pip3 install pywinrm
pip3 install pyvmomi
pip3 install ansible

# Terraform
wget https://releases.hashicorp.com/terraform/1.11.3/terraform_1.11.3_linux_amd64.zip
unzip terraform_1.11.3_linux_amd64.zip
mv terraform /usr/local/bin/

# PowerShell
wget -q https://packages.microsoft.com/config/ubuntu/22.04/packages-microsoft-prod.deb
dpkg -i packages-microsoft-prod.deb
apt-get update
apt-get install -y powershell

# Attempt at making PS Gallery not take ages to install modules
# from https://github.com/PowerShell/PowerShellGallery/issues/171
# MS posted on the above thread that they did improvement in early may 2022, maybe this won't be necessary anymore, but it doesn't hurt.
pwsh -c "&{Install-PackageProvider NuGet -Scope AllUsers -Force -Verbose}"
pwsh -c "&{Set-PSRepository -Name PSGallery -InstallationPolicy Trusted}"
pwsh -c "&{Install-Module PowerShellGet -Scope AllUsers -Force}"
pwsh -c "&{Install-Module PSReadLine -Scope AllUsers -Force}"

# PowerShell AZ module
pwsh -c "&{Install-Module -Name Az -AllowClobber -Scope AllUsers -Force -Verbose}"

# Install NPM
curl -fsSL https://deb.nodesource.com/setup_18.x | bash -
apt-get install -y nodejs

# Check versions
node -v
npm -v

# Prereqs for Cypress to work properly in Docker
apt-get install -y --no-install-recommends \
    libgtk2.0-0 \
    libgtk-3-0 \
    libgbm-dev \
    libnotify-dev \
    libgconf-2-4 \
    libnss3 \
    libxss1 \
    libasound2 \
    libxtst6 \
    xauth \
    xvfb

#Chrome browser
 wget --no-verbose -O /usr/src/google-chrome-stable_current_amd64.deb "https://dl.google.com/linux/direct/google-chrome-stable_current_amd64.deb"
 apt-get install fonts-liberation xdg-utils
 dpkg -i /usr/src/google-chrome-stable_current_amd64.deb
 apt-get install -f -y
 rm -f /usr/src/google-chrome-stable_current_amd64.deb

# X-Ray 
apt-get install -y --no-install-recommends detox jq

# Force Cypress binary install + verification
npm install -g --unsafe-perm cypress
cypress install
cypress verify
cypress --version

# Delete cached files we don't need anymore
apt-get clean

# Delete index files we don't need anymore
rm -rf /var/lib/apt/lists/*