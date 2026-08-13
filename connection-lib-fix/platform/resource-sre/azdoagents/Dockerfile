# https://docs.microsoft.com/en-us/azure/devops/pipelines/agents/docker
FROM ubuntu:22.04

# To make it easier for build and release pipelines to run apt-get,
# configure apt to not require confirmation (assume the -y argument by default)
ENV DEBIAN_FRONTEND=noninteractive
RUN echo "APT::Get::Assume-Yes \"true\";" > /etc/apt/apt.conf.d/90assumeyes

# Run shell script that install capabilities
COPY <-config_setup_path-> .
RUN chmod +x setup.sh && ./setup.sh

# Create a new user and change directory ownership
RUN adduser --disabled-password \
  --home /azp \
  --uid 1001 \
  --gecos '' azdoagent && chown -R azdoagent /azp

# add azdoagent to sudoers
RUN usermod -aG sudo azdoagent
RUN echo "azdoagent    ALL=(ALL:ALL) NOPASSWD:ALL" >> /etc/sudoers

# impersonate into the new user with non-root privileges
USER azdoagent

# Setup the agent
ARG TARGETARCH=amd64
ARG AGENT_VERSION=<-ubuntu_agent_version->

WORKDIR /azp
RUN if [ "$TARGETARCH" = "amd64" ]; then \
      AZP_AGENTPACKAGE_URL=https://download.agent.dev.azure.com/agent/${AGENT_VERSION}/vsts-agent-linux-x64-${AGENT_VERSION}.tar.gz; \
    else \
      AZP_AGENTPACKAGE_URL=https://download.agent.dev.azure.com/agent/${AGENT_VERSION}/vsts-agent-linux-${TARGETARCH}-${AGENT_VERSION}.tar.gz; \
    fi; \
    curl -LsS "$AZP_AGENTPACKAGE_URL" | tar -xz

# copy and give execute permission to start.sh
COPY resource-sre/azdoagents/start.sh .
RUN sudo chmod +x start.sh

ENTRYPOINT [ "./start.sh" ]