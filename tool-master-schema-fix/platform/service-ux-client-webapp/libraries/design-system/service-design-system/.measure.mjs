import { chromium } from 'playwright'
const b=await chromium.launch()
async function widthOf(id, w, h){
  const ctx=await b.newContext(); const p=await ctx.newPage({viewport:{width:w,height:h}})
  await p.goto(`http://localhost:6006/iframe.html?cb=${Date.now()}&viewMode=story&id=${id}`,{waitUntil:'networkidle'});await p.waitForTimeout(1200)
  // ensure closed then open
  const trig=p.locator('[data-testid="calendar-trigger-button"]').first()
  await trig.click({force:true}).catch(()=>{})
  await p.waitForSelector('[data-testid$="range-calendar"]',{timeout:5000}).catch(()=>{})
  await p.waitForTimeout(400)
  const cal=p.locator('[data-testid$="range-calendar"]').first()
  const box=await cal.boundingBox().catch(()=>null)
  // also the popover (dialog) width
  const dlg=p.locator('[role="dialog"]').first()
  const dbox=await dlg.boundingBox().catch(()=>null)
  const grids=await cal.locator('table').count()
  console.log(`${id} @${w}x${h}: grids=${grids} calW=${box?Math.round(box.width):'?'} popoverW=${dbox?Math.round(dbox.width):'?'}`)
  await ctx.close()
}
await widthOf('components-current-datetime-basicdaterangepicker--two-month-calendar', 1200, 1000)
await widthOf('components-current-datetime-basicdaterangepicker--single-month-calendar-opt-out', 800, 1000)
await widthOf('components-current-datetime-basicdaterangepicker--independent-two-month-calendar', 1200, 1000)
await b.close()
