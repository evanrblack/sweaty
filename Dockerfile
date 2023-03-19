FROM node:18-alpine

# download deps
RUN ["apk", "add", "--no-cache", "--virtual", ".build-deps", "python3", "make", "g++", "libtool", "autoconf", "automake"]
RUN ["apk", "add", "--no-cache", "ffmpeg"]

# set up project
USER node
RUN ["mkdir", "/home/node/sweaty"]
WORKDIR /home/node/sweaty

# install node packages
COPY package.json .
COPY package-lock.json .
RUN ["npm", "ci"]

# delete build deps
USER root
# RUN ["apk", "del", ".build-deps"]

# finish setup
USER node
COPY src src
EXPOSE 8080
CMD ["npm", "start"]
