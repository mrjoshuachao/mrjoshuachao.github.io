// One-way clutch. Radians are measured in the plane of the book.
// Only the elastic displacement can be negative. It never feeds forward speed.
export const maxGestureSpeed=30
export class Wheel {
  constructor() { this.reset() }
  reset() {
    this.base = this.speed = this.spring = this.springVelocity = 0
    this.twist = this.filtered = this.go = this.lastMove = 0
    this.pressed = false
    this.reverse = false
    this.boosting = false
  }
  get angle() { return this.base + this.spring }
  get displaySpeed() { return Math.max(this.speed, this.pressed ? this.filtered : 0) }
  down(at) {
    this.pressed = true
    this.lastMove = at
    this.twist = this.filtered = this.go = 0
    this.springVelocity = 0
    this.entry = this.speed
    this.boosting = this.speed>2
    this.reverse = false
  }
  move(delta, at) {
    if(!this.pressed || Math.abs(delta)<.0005) return
    const dt=Math.max(.004, Math.min(.10, at-this.lastMove))
    this.lastMove=at
    if (delta<0) {
      if (!this.reverse && this.go>.025 && delta>-.035) return
      this.twist=Math.min(this.twist-delta,1.1)
      this.spring=-.255*(1-Math.exp(-this.twist/.33))
      this.reverse=true
      this.go=this.entry=this.filtered=this.speed=0
      this.boosting=false
      return
    }
    if (this.reverse) {
      this.twist=Math.max(0,this.twist-delta)
      this.spring=-.255*(1-Math.exp(-this.twist/.33))
      if(this.twist>0) return
      this.reverse=false
    }
    this.go+=delta
    this.spring=0
    this.filtered += (Math.min(maxGestureSpeed,delta/dt)-this.filtered)*(1-Math.exp(-dt/.049))
    if(!this.boosting) {
      this.speed=0
      this.base+=delta
    } else {
      // A second flick adds torque without stopping a spinning wheel.
      this.speed=Math.min(28,Math.max(this.speed,this.entry*.93+Math.min(this.go*3.7,this.filtered*.66)))
    }
  }
  up(at,cancel=false) {
    if (!this.pressed) return
    this.pressed=false
    const speed=this.filtered*Math.exp(-Math.max(0,at-this.lastMove-.045)*13)
    if(!cancel && !this.reverse && this.go>.045) {
      const kick=Math.min(speed*1.14, this.go*16,28)
      this.speed=this.boosting ? Math.min(28,Math.max(this.speed,kick+this.entry*.68)) : kick
    }
    this.reverse=false
    this.filtered=0
  }
  step(dt,at) {
    if(this.pressed && at-this.lastMove>.09) this.filtered*=Math.exp(-dt*12)
    if(!this.pressed || this.boosting) {
      if (this.speed>0) {
        const next = Math.max(0,(this.speed+1.5)*Math.exp(-.38*dt)-1.5)
        this.base+=(this.speed+next)*dt*.5
        this.speed=next
      }
    }
    if(!this.pressed && (this.spring || this.springVelocity)) {
      // Analytic underdamped spring, stable even on slow camera frames.
      const a=this.spring,b=(this.springVelocity+12*a)/17
      const p=Math.cos(17*dt),q=Math.sin(17*dt),k=Math.exp(-12*dt)
      this.spring=k*(a*p+b*q)
      this.springVelocity=k*17*(b*p-a*q)-12*this.spring
      if(Math.abs(this.spring)+Math.abs(this.springVelocity)<.0006) this.spring=this.springVelocity=0
    }
    if(this.base>Math.PI*2000) this.base%=Math.PI*2
  }
}
