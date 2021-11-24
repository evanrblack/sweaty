import {
  CopyObjectCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import * as fs from 'fs';

import CONFIG from './config.js';

const client = new S3Client({
  accessKeyId: CONFIG.aws.accessKeyId,
  secretAccessKey: CONFIG.aws.secretAccessKey,
  region: CONFIG.aws.region,
});

const bucketName = 'sweaty';

export async function objectExists(key) {
  const command = new HeadObjectCommand({ Bucket: bucketName, Key: key });
  try {
    await client.send(command);
    return true;
  } catch (err) {
    if (err.name == 'NotFound') {
      return false;
    } else {
      throw err;
    }
  }
}

export async function getReadStream(key) {
  try {
    console.log(new Date(), `Getting read stream for ${key}`);
    const command = new GetObjectCommand({ Bucket: bucketName, Key: key });
    const object = await client.send(command);
    console.log(object);
    return object.Body;
  } catch (err) {
    throw err;
  }
}

export async function uploadObject(key, body) {
  const command = new PutObjectCommand({ Bucket: bucketName, Key: key, Body: body, ACL: 'public-read' });
  await client.send(command);
}

export async function renameObject(from, to) {
  const command = new CopyObjectCommand({ Bucket: bucketName, CopySource: `/${bucketName}/${from}`, Key: to });
  await client.send(command);
  await deleteObject(from);
}

export async function deleteObject(key) {
  const command = new DeleteObjectCommand({ Bucket: bucketName, Key: key });
  await client.send(command);
}

export async function listObjects() {
  const endpoint = await client.config.endpoint();
  const command = new ListObjectsV2Command({ Bucket: bucketName });
  const output = await client.send(command);
  return output.Contents.map(object => {
    const key = object.Key;
    const url = `${endpoint.protocol}//${endpoint.hostname}/${bucketName}/${key}`;
    return { key, url };
  });
}
