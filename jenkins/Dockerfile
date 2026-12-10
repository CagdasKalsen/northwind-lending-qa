# Local Jenkins for the Northwind QA pipeline (lab use, not for production).
# Adds what the Jenkinsfile needs: Docker CLI and Compose (talks to the host Docker through the socket),
# Node.js 22 for the Playwright suite, and Chromium with its system libraries.
FROM jenkins/jenkins:lts-jdk21

USER root

RUN apt-get update \
 && apt-get install -y --no-install-recommends ca-certificates curl gnupg \
 && install -m 0755 -d /etc/apt/keyrings \
 && curl -fsSL https://download.docker.com/linux/debian/gpg -o /etc/apt/keyrings/docker.asc \
 && echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/debian $(. /etc/os-release && echo $VERSION_CODENAME) stable" > /etc/apt/sources.list.d/docker.list \
 && apt-get update \
 && apt-get install -y --no-install-recommends docker-ce-cli docker-compose-plugin \
 && curl -fsSL https://deb.nodesource.com/setup_22.x | bash - \
 && apt-get install -y --no-install-recommends nodejs \
 && rm -rf /var/lib/apt/lists/*

# Chromium and its system libraries, installed once at build time.
# The Jenkins user cannot run apt, so the pipeline does not install browsers itself.
ENV PLAYWRIGHT_BROWSERS_PATH=/opt/ms-playwright
RUN npx -y playwright@1.65.2 install --with-deps chromium \
 && chmod -R a+rwX /opt/ms-playwright

# Plugins, pinned by the image build.
RUN jenkins-plugin-cli --plugins configuration-as-code workflow-aggregator git job-dsl

# The jenkins user needs to use the Docker socket. On Docker Desktop the socket belongs to group root.
RUN usermod -aG root jenkins

# The repo is mounted from the host, owned by another user: let git read it.
RUN git config --system --add safe.directory '*'

USER jenkins
