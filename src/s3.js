const aws = require('aws-sdk');
const fs = require('fs');

const config = require ('./config');

const s3 = new aws.S3({
  accessKeyId: config.aws.accessKeyId,
  secretAccessKey: config.aws.secretAccessKey,
  region: config.aws.region,
});

const bucketName = 'sweaty';

async function objectExists(key) {
  try {
    await s3.headObject({ Bucket: bucketName, Key: key }).promise();
    return true;
  } catch (e) {
    if (e.code == 'NotFound') return false;
    throw e;
  }
}

function getReadStream(key) {
  try {
    console.log(new Date(), `Getting read stream for ${key}`);
    const request = s3.getObject({ Bucket: bucketName, Key: key });
    return request.createReadStream();
  } catch (e) {
    throw e;
  }
}

async function uploadObject(key, body) {
  const params = {
    Bucket: bucketName,
    Key: key,
    Body: body,
    ACL: 'public-read'
  };
  await s3.upload(params).promise();
}

async function renameObject(from, to) {
  await s3.copyObject({ Bucket: bucketName, CopySource: `/${bucketName}/${from}`, Key: to }).promise();
  await deleteObject(from);
}

async function deleteObject(key) {
  await s3.deleteObject({ Bucket: bucketName, Key: key }).promise();
}

async function listObjects() {
  const href = s3.endpoint.href;
  const response = await s3.listObjectsV2({ Bucket: bucketName }).promise();
  return response.Contents.map(object => {
    const key = object.Key;
    const url = `${href}${bucketName}/${key}`;
    return { key, url };
  });
}

module.exports = {
  objectExists,
  getReadStream,
  uploadObject,
  renameObject,
  deleteObject,
  listObjects
};
