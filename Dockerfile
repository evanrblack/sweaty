FROM node:lts-alpine


# download deps
RUN apk add --no-cache --virtual .build-deps python make g++ \
  && apk add --no-cache ffmpeg


# set up project
USER node
RUN mkdir /home/node/sweaty
WORKDIR /home/node/sweaty

COPY package.json .
COPY package-lock.json .
COPY src src

RUN npm install --production


# remove build deps
USER root
RUN apk del .build-deps


# finish setup
EXPOSE 8080
USER node
CMD npm start
