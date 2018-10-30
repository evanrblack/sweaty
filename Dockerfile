FROM node:alpine

USER node
RUN mkdir /home/node/sweaty
WORKDIR /home/node/sweaty

COPY package.json .
COPY package-lock.json .
COPY src src

RUN npm install

CMD npm start
