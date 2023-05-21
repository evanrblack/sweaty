import { execFile } from 'node:child_process';

export class Snipper {
  // given a url, start, and end, do your thing.
  // name should not matter, that's the storage's problem.
  // remember to normalize the audio.
  // check lengthSeconds, prevent 30+ minutes
  // cache them somewhere in temp
  // promise readable stream
  // first step, check if we have that video already, if not, go DL and store it under the video ID.
}
