FROM node

USER node
RUN mkdir /home/node/sweaty

WORKDIR /home/node/sweaty

COPY package.json .
COPY captain.ogg .
COPY src src

RUN npm install

CMD npm start
