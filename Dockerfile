FROM node:26-alpine

# install runtime deps and prepare service directories
RUN apk add --no-cache ffmpeg \
  && mkdir -p /opt/sweaty /var/lib/sweaty \
  && chown node:node /opt/sweaty /var/lib/sweaty

# set up project
USER node
WORKDIR /opt/sweaty
ENV SWEATY_SNIP_STORAGE_DIR=/var/lib/sweaty

# install node packages
COPY --chown=node:node package.json package-lock.json ./
RUN ["npm", "ci", "--omit=dev"]

# finish setup
COPY --chown=node:node src src
CMD ["node", "src/main.js"]
