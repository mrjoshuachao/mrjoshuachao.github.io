import {createTracker} from './recognition.js?v=steady1'

// The bundled controller requests a 2D input canvas from the DOM. In
// this worker that canvas and the GPU detector both run off the UI thread.
self.document={createElement(type){
  if(type==='canvas')return new OffscreenCanvas(1,1)
  throw new Error('Unsupported worker element')
}}
let tracker,probe
function sameImage(frame,reference){
  if(!probe)probe=new OffscreenCanvas(32,32).getContext('2d',{willReadFrequently:true})
  probe.drawImage(frame,0,0,32,32)
  const pixels=probe.getImageData(0,0,32,32).data
  let error=0,opposite=0
  // Compare green-channel luminance at the same and opposite points.
  for(let i=1,j=pixels.length-3;i<pixels.length;i+=4,j-=4){
    error+=Math.abs(pixels[i]-reference[i])
    opposite+=Math.abs(pixels[i]-reference[j])
  }
  return error<1024*12 && opposite>error*2+1024*3
}
self.onmessage=async ({data:{config,frame,now,layout,reference}})=>{
  try {
    if(config){
      const {C:Controller}=await import('./vendor/controller-mGt1s8dJ.js')
      tracker=createTracker(Controller,config)
      self.postMessage(tracker.info)
    }else {
      if(frame.displayWidth){
        if(reference && !sameImage(frame,reference)){
          self.postMessage({mismatch:true})
          return
        }
        frame.width=frame.displayWidth
        frame.height=frame.displayHeight
      }
      self.postMessage(await tracker.step(frame,now,layout))
    }
  }catch(e){
    self.postMessage({error:e.message||'Recognition failed'})
  }finally{frame?.close()}
}
