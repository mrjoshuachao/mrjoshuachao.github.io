import {createTracker} from './recognition.js?v=fps1'

// The bundled controller requests a 2D input canvas from the DOM. In
// this worker that canvas and the GPU detector both run off the UI thread.
self.document={createElement(type){
  if(type==='canvas')return new OffscreenCanvas(1,1)
  throw new Error('Unsupported worker element')
}}
let tracker
self.onmessage=async ({data:{config,frame,now}})=>{
  try {
    if(config){
      const {C:Controller}=await import('./vendor/controller-mGt1s8dJ.js')
      tracker=createTracker(Controller,config)
      self.postMessage(tracker.info)
    }else {
      if(frame.displayWidth){
        // InputLoader uses the dimensions exposed by image and video elements.
        frame.width=frame.displayWidth
        frame.height=frame.displayHeight
      }
      self.postMessage(await tracker.step(frame,now))
    }
  }catch(e){
    self.postMessage({error:e.message||'Recognition failed'})
  }finally{frame?.close()}
}
