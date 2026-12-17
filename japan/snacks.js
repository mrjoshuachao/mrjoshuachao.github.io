// 手刻商店街圖案。重複放在同一張卡上也不需要共用 SVG id。
window.snackArt=(()=>{
 const ink='#512e20',cream='#fff4d9',rice='#fffbe9',buff='#e6bc84',gold='#f7ae41',ochre='#c5722f',
  red='#c7432b',coral='#f5774f',wine='#8c3024',pink='#f39c94',pine='#204e48',jade='#54897a',
  moss='#99ad59',lime='#d4d887',mist='#9ec7b5',white='#fffdf2',n='none'
 const path=(f,d,w=2.4,s=ink)=>`<path fill="${f}" stroke="${s}" stroke-width="${w}" d="${d}"/>`
 const fill=(f,d)=>path(f,d,0,n)
 const line=(d,c=ink,w=1.55)=>path(n,d,w,c)
 const oval=(x,y,a,b,f,w=2.3,s=ink)=>`<ellipse cx="${x}" cy="${y}" rx="${a}" ry="${b}" fill="${f}" stroke="${s}" stroke-width="${w}"/>`
 const dot=(x,y,r,f=ink)=>oval(x,y,r,r,f,0,n)
 const group=(t,v)=>`<g transform="${t}">${v}</g>`
 const many=(count,draw)=>Array.from({length:count},(_,i)=>draw(i)).join('')
 const seed=(x,y,r=0,c=cream)=>group(`translate(${x} ${y}) rotate(${r})`,oval(0,0,1,2.4,c,0,n))
 const hatch=(x,y,num,c=ink,angle=0,w=3)=>group(`translate(${x} ${y}) rotate(${angle})`,line(many(num,i=>`M${i*w} 0l-2 3`),c,.95))
 const glint=(x,y,r=5,f=gold)=>group(`translate(${x} ${y}) scale(${r/5})`,path(f,'M0-7Q1-1 5 0 1 1 0 7-1 1-5 0-1-1 0-7Z',1.5))
 const steam=(x,y)=>group(`translate(${x} ${y})`,line('M0 0C6-9-8-10 0-20M13-4c6-7-5-8 1-14M-12-3c5-6-5-8 0-12','#a36139',2.7))
 const leaf=(x,y,r=0,z=1)=>group(`translate(${x} ${y}) rotate(${r}) scale(${z})`,path(jade,'M0 0Q0-16 29-14 20 4 0 0Z',1.8)+line('M1 0L23-11M7-3l3-6m2 4 6 1',pine,1.4))
 const berry=(x,y,z=1)=>group(`translate(${x} ${y}) scale(${z})`,
  path(red,'M-12 1Q-10-7-4-4 11-10 13 2Q13 10 1 20-13 11-12 1Z')+
  fill(coral,'M-10 2Q-8-5 1-3 4 1-7 9Z')+
  path(jade,'M-2 0-13-6-4-6-2-12 3-7 12-8 7-3 10 0 1-2-5 3Z',1.6)+
  line('M-7 3l1 2m5-1v2m7-4-1 2m-8 5 1 2m5-3-1 2m-1 4v1',cream,1.7))
 const plate=()=>oval(60,68,53,29,pine)+oval(60,64,54,29,cream)+oval(60,64,47,24,n,1.5,jade)+oval(60,65,41,19,buff,1.3)
 const bowl=(a,b,soup)=>path(a,'M38 83L39 96Q60 104 81 96L82 83Z')+
  path(a,'M9 49Q15 94 60 94T111 49Z')+
  fill(b,'M14 57Q29 91 71 91 30 98 16 68Z')+
  line('M17 70Q60 101 103 70',b,3)+line('M22 77Q60 101 98 77',b,1.2)+
  oval(60,49,51,23,cream)+oval(60,49,45,18,soup,1.7)+
  hatch(29,83,5,b,22)+line('M44 95q10 3 27 1',b,1.5)
 const tofu=(x,y,r)=>group(`translate(${x} ${y}) rotate(${r})`,path(buff,'M0 0L12-4 21 0 21 8 9 13 0 8Z',1.6)+path(rice,'M0 0L12-4 21 0 9 5Z',1.35)+line('M9 5v7',ink,1))
 const scallions=(x,y)=>group(`translate(${x} ${y}) rotate(-18)`,many(5,i=>oval((i%3)*8,Math.floor(i/3)*6-(i%2)*2,4.4,2.7,lime,1.9,pine)))
 const pictures={
 ice:()=>path(gold,'M33 54L58 102Q61 106 64 102L86 54Z')+
  fill(ochre,'M35 57L60 102 51 67 81 62 86 54Z')+
  line('M42 69l19 26M44 60l24 29M58 60l15 18M71 60l7 9M48 82l19-22M54 92l24-28M60 98l8-10M44 73l9-12','#9f5023',1.7)+
  path(gold,'M30 52Q60 59 89 52L87 62Q62 70 32 62Z')+
  line('M34 58q18 5 45 2',cream,2.5)+
  path(rice,'M35 40Q25 30 45 24C53 21 57 13 55 6Q76 8 77 23 89 24 85 36Q98 42 90 52C82 63 57 60 40 57 22 55 26 45 35 40Z')+
  fill(buff,'M58 10Q80 20 45 31 75 28 75 22 75 15 58 10M36 41Q29 46 34 50 53 59 81 54 70 63 38 55 21 50 36 41M78 24Q82 29 62 37L83 36 85 30Z')+
  line('M76 23Q60 32 40 30M85 36C76 32 52 46 35 40M42 50q7 2 22-2',ink,1.7)+glint(18,30,6)+glint(101,21,5)+dot(101,60,2,red),
 milk:()=>group('rotate(-7 60 55)',
  path(cream,'M31 10H69V20L91 34V88L70 100H31V35L41 21H31Z')+
  path(mist,'M69 10H80V20L91 34 70 44 70 30Z')+
  path(jade,'M31 10H80V19H31Z')+
  path(rice,'M31 19H70L80 35 70 41H20Z')+
  path(cream,'M20 41H70V100H20Z')+path(mist,'M70 41L91 33V88L70 100Z')+
  line('M77 44v46M85 41v44',jade,1.4)+hatch(78,77,4,pine,-23)+
  dot(45,62,16,red)+path(pine,'M20 78L33 65 38 68 51 52 70 75V91H20Z',1.4)+
  fill(rice,'M42 66L51 54 60 66 53 62 51 68 49 62Z')+
  path(jade,'M20 77Q51 91 70 76V94H20Z',1.4)+line('M24 84q22 9 43-1M31 30h32',cream,2)+line('M32 23h33',pine)+glint(103,21,5)),
 noodles:()=>bowl(red,cream,ochre)+
  fill(pine,'M23 46L31 23 49 31 45 53Z')+line('M30 44l4-15m3 15 3-11',jade)+
  line('M29 54q9-6 17-1t17 2 22-3M37 59q10-5 21 0t19-1M48 63q7-3 16 0',gold,3)+
  many(5,i=>line(`M${56+i*5} 21q-6 11 0 19t-2 13`,ink,5.8)+line(`M${56+i*5} 21q-6 11 0 19t-2 13`,gold,3.4))+
  group('rotate(22 38 48)',oval(38,48,13,10,rice,1.7)+oval(39,49,7,5.5,gold,1.5)+dot(37,47,1.5,white))+
  scallions(75,44)+line('M49 21L110 4M50 25L114 12',ink,5)+line('M49 21L110 4M50 25L114 12',coral,2.2)+glint(20,16,4),
 rice:()=>leaf(59,92,4,1.85)+
  path(buff,'M10 80Q7 67 41 21 53 3 66 12 80 10 93 35L111 69Q118 91 94 92L33 98Q12 100 10 80Z')+
  path(rice,'M10 77Q12 63 41 21 54 4 65 16L95 65Q107 87 89 91L32 97Q11 99 10 77Z')+
  path(pine,'M38 97L34 55Q54 49 76 53L81 93Z')+
  line('M41 61l3 27m4-27 2 11m17-9 3 24m-11-5 1 9',jade,2)+
  dot(54,36,11,red)+dot(51,33,3,coral)+
  line('M22 68l2-3m3 16 3-3m1-22 1-3m3-11 2-2m34-5 2 4m12 22-2-4m3 20 2-1',buff,2.7)+hatch(95,87,5,ochre,-20)+glint(18,27,5),
 curry:()=>plate()+path(rice,'M19 61Q12 54 24 45 20 35 33 35 37 23 48 28 55 21 64 29 74 25 79 35 91 37 86 47L54 72 29 69Z')+
  line('M27 49l5-4m2-6 4-3m3 14 3-3m5-11 3 1m5-6 4 1',buff,2.3)+
  path(ochre,'M22 60Q27 54 43 58 59 59 55 49 60 35 78 42 94 41 100 56 111 75 80 81Q30 91 22 60Z',2)+
  path(gold,'M53 63l15-8 11 9-13 9Z M73 49l10-4 7 8-10 5Z',1.7)+
  path(coral,'M34 65l6-5 11 5-3 9Z M82 68l9-11 5 7-6 7Z',1.5)+
  dot(57,74,3.2,moss)+dot(74,54,2.2,moss)+
  group('rotate(-19 82 30)',oval(81,30,13,8,mist)+path(jade,'M91 28L114 26Q119 29 114 32H91Z',1.6)+line('M72 29q6-8 14-2',white,2)),
 tea:()=>oval(60,91,45,9,red)+oval(60,87,45,9,gold)+
  path(jade,'M22 39Q24 76 34 87 58 101 85 87 96 77 98 39Z')+
  fill(pine,'M28 52Q31 92 51 89L44 55ZM82 53L76 89Q92 86 93 50Z')+
  line('M32 79Q61 98 88 79',cream,2)+
  oval(60,38,38,14,cream)+oval(60,40,32,10,moss,1.6)+
  line('M35 40Q45 31 70 35M47 44l9-1',lime,2.5)+steam(58,24)+
  many(5,i=>group(`rotate(${72*i} 61 70)`,oval(61,63,4.6,6,cream,1.1)))+dot(61,70,3.5,red)+hatch(36,75,3,mist,30),
 coffee:()=>oval(58,85,51,14,pine)+oval(58,81,51,14,cream)+oval(58,82,42,9,buff,1.4)+
  path(cream,'M84 44C115 24 122 70 80 72L78 64C109 65 113 35 86 53Z')+
  path(rice,'M17 38Q16 81 42 84H66Q89 78 91 38Z')+fill(buff,'M19 45Q23 80 44 82H55Q33 78 36 51Z')+
  line('M21 56Q55 73 87 55M27 69Q54 81 82 68',jade,3)+
  oval(54,39,37,14,rice)+oval(54,41,32,10,ink,1.8)+
  fill(cream,'M54 48Q30 37 44 36 49 35 54 40 62 34 68 37 74 40 54 48Z')+steam(54,22)+
  group('rotate(-29 88 86)',oval(88,86,10,6,ochre)+line('M79 85q7 5 11 1t6 0'))+glint(101,19,4),
 cake:()=>oval(60,83,52,16,cream)+oval(60,83,44,12,buff,1.3)+
  path(gold,'M15 40L95 31 105 45 103 86 16 83Z')+
  path(rice,'M15 55L104 55 104 70 15 68Z',1.6)+
  many(4,i=>group(`translate(${28+21*i} 66)`,path(red,'M-7 0Q0-17 7 0Z',1.2)+dot(1,-4,1.5,cream)))+
  fill(ochre,'M90 50L104 46 102 85H88Z')+hatch(45,76,7,ochre)+
  path(cream,'M15 40L76 21Q99 24 105 41V55Q97 61 91 50 84 58 76 51 69 55 62 48 54 56 43 48L15 46Z')+
  line('M17 40L94 42 102 40',buff,2)+berry(74,17,1.08)+
  path(white,'M38 37Q32 29 41 28 41 21 49 20L49 13Q63 20 58 26 69 33 60 38Z',1.8)+
  line('M42 28q9 5 15-2M39 34q9 4 16-1',buff,2)+glint(20,22)+glint(103,14,4),
 bread:()=>group('rotate(-10 60 55)',path(ochre,'M21 87V53Q2 29 30 17 47 6 62 15 93 6 103 26 113 41 100 55V84L80 96H29Q21 96 21 87Z')+
  path(gold,'M21 87V53Q3 36 22 25 33 17 48 23 79 12 87 37 90 45 79 55V95H29Q21 96 21 87Z')+
  path(cream,'M28 88V49Q11 34 32 29 42 26 50 31 62 22 75 34 84 41 72 52V88Z',1.6)+
  line('M85 50L99 43M86 57L97 50M86 80L95 76',ink,1.3)+hatch(85,87,4,ink,-25)+
  line('M36 39l2-3m-2 32 3-2m24 14 1-3m2-33-2-3',buff,3)+
  path(gold,'M35 54l22-9 10 16-22 9Z',1.9)+path(lime,'M34 50l22-9 11 15-22 10Z',1.7)+line('M40 51l13-6',cream,2)),
 sushi:()=>leaf(55,82,-7,2)+leaf(13,72,59,1.4)+
  group('rotate(-9 60 56)',path(rice,'M15 59Q19 40 54 43L98 48Q111 60 104 76 99 84 91 79 82 88 74 83 66 89 56 84 44 89 38 83 20 86 15 73Z')+
  line('M29 67l4-3m11 11 1-4m11-4 3-2m15 9 3-3m6-6 1-3M90 76l2-4',buff,3.1)+
  path(coral,'M6 58Q13 27 50 26L90 30Q108 34 113 59C86 49 35 66 6 69Z')+
  fill(red,'M8 57L96 40Q104 46 111 56C85 46 47 60 9 66Z')+
  line('M29 35L42 54M43 29L56 51M60 29L72 48M77 31L86 45M94 35l4 10',cream,4.2)+
  line('M15 51q10-15 21-17',rice,2.1)+
  path(pine,'M48 27L65 27Q72 47 71 83L54 86Q52 52 48 27Z')+
  line('M52 31l4 20M65 51l1 24',jade,2))+glint(103,15)+glint(17,28,4),
 fish:()=>group('rotate(-12 60 55)',
  path(jade,'M40 37Q52 14 70 24L62 39M49 71L58 84 68 72M84 52L113 31 108 54 114 76 84 63Z')+
  line('M97 49l11-9M99 59l9 8M48 31l8-6m-1 5 5-4')+
  path(mist,'M9 53Q46 7 92 54L94 60Q54 102 10 62L16 58Z')+
  fill(pine,'M15 49Q50 15 91 55 56 41 15 49Z')+
  fill(cream,'M13 63Q52 79 89 61 47 96 13 63Z')+
  line('M38 42Q46 60 33 71M15 58l9 1')+
  oval(28,51,6,6,rice,1.6)+dot(27,51,4)+dot(26,50,1.5,white)+
  many(2,j=>many(4,i=>line(`M${47+i*9} ${48+j*10}q7 4 0 8`,pine,1.2)))+
  path(jade,'M40 60Q47 55 61 68L47 71Z',1.6)+hatch(54,39,6,cream,11))+
  line('M12 92q8 6 19 0t19 0M70 93q8 6 19 0t18 0',jade,2.2)+dot(12,39,3,mist)+dot(19,27,5,mist),
 fruit:()=>oval(47,53,37,37,moss)+
  many(5,i=>line(`M${26+10*i} ${25-6*Math.sin(i*.78)}q${-19+9*i} 22 0 ${54+12*Math.sin(i*.78)}`,lime,1.6))+
  line('M18 35Q44 51 75 34M14 46Q43 62 81 45M13 57Q42 73 79 57M17 68Q44 85 74 64',lime,1.8)+
  line('M45 19L44 9M30 8L58 10',ink,6)+line('M45 19L44 9M30 8L58 10',jade,3)+leaf(50,12,25,.85)+
  group('rotate(-15 68 66)',path(pine,'M25 54H109Q106 98 65 97 27 95 25 54Z')+
  path(coral,'M30 54H104Q98 90 66 89 36 88 30 54Z',2,cream)+
  path(gold,'M31 54L51 42H98L104 54Z',1.7)+line('M53 50q10-10 29-3l6 4Z',ochre,2)+
  many(6,i=>seed(53+5*i,57+Math.sin(i*.62)*6,35-i*13))+line('M40 65q9 19 29 17',gold,3))+glint(102,23),
 snack:()=>group('rotate(-9 60 55)',
  path(ochre,'M44 37L57 21 74 36M45 73L63 90 70 72M86 56L112 32 106 55 114 78 86 66Z')+
  path(gold,'M8 53Q22 25 53 27 78 28 98 56L98 64Q75 87 44 87 14 84 7 64L14 60Z')+
  fill(ochre,'M12 65Q44 95 95 64C75 86 27 97 12 65Z')+
  oval(29,47,9,9,ochre)+dot(29,47,5.2)+dot(27,45,2,cream)+
  line('M38 39Q51 52 36 75M13 60l13 3M96 49l12-10M100 55l6-1m-7 9 9 7',ink,2.2)+
  many(3,j=>many(4,i=>line(`M${47+i*10} ${38+12*j+Math.max(0,i*2-j*4)}q10 5 0 11`,'#9b4a25',2.2)))+
  path(ochre,'M40 64Q51 57 63 71L44 76Z',1.9)+line('M21 38q12-10 26-7',cream,2))+steam(40,21),
 soup:()=>bowl(wine,gold,'#cb8138')+tofu(31,43,-8)+tofu(55,53,-4)+tofu(73,44,13)+
  fill(pine,'M29 53q11-5 14 4l5 6-14-4ZM55 37q4-4 8 1t12-1l-9 12-11-4Z')+
  scallions(49,43)+scallions(82,54)+line('M49 61l4 1M27 48l-2 4M80 39l7 2',cream,2)+steam(59,22),
 store:()=>path(cream,'M16 44H104V94H16Z')+
  path(ochre,'M10 94H110V100H10Z')+
  path(pine,'M4 40L25 12H95L116 40Z')+
  many(10,i=>line(`M${27+7.3*i} 15L${11+i*11} 37`,jade,3.3))+
  path(gold,'M5 38H115V46H5Z')+
  path(ink,'M42 50H78V93H42Z')+path(buff,'M45 53H75V92H45Z',1.55)+
  line('M50 55V90M55 55V90M60 55V90M65 55V90M70 55V90M45 75H75',ink,1.7)+
  many(3,i=>path(red,`M${38+15*i} 46h14v20h-14Z`,1.4)+dot(45+15*i,56,3.7,cream))+
  many(2,i=>group(`translate(${28+64*i} 0)`,line('M0 47v37',ink,8)+oval(0,65,9,14,coral)+line('M-7 60H7M-8 65H8M-7 70H7',wine,1.7)))+
  path(cream,'M45 8H75V29H45Z')+dot(60,18,8,red)+fill(pine,'M46 28L56 17 61 21 65 15 74 28Z'),
 dango:()=>group('rotate(32 60 55)',line('M60 24V111',ink,8)+line('M60 24V111',buff,4)+
  [moss,rice,pink].map((c,i)=>group(`translate(60 ${81-31*i})`,oval(0,0,20,18,c)+
  fill([jade,buff,red][i],'M-17 2Q3 20 18-3 16 14 2 16-13 17-17 2Z')+
  line('M-12-6q3-5 9-5',white,3.4)+hatch(5,11,3,ink,-22))).join(''))+glint(25,33)+glint(96,69,6),
 drum:()=>group('rotate(-17 58 54)',path(red,'M20 31Q9 60 20 82C25 107 96 107 100 82Q111 60 100 31Z')+
  fill(wine,'M21 35Q15 84 55 94 11 94 21 35M89 36Q101 66 88 93 112 84 98 35Z')+
  line('M25 53L34 80 45 59 58 86 71 59 84 80 95 51',gold,3.2)+
  line('M19 74Q61 103 101 74',ink,3)+oval(60,31,41,24,buff)+oval(60,29,34,17,cream,1.6)+
  many(12,i=>dot(60+37*Math.cos(i*.524),31+20*Math.sin(i*.524),1.9)))+
  line('M60 28L20 8M71 30L109 7',ink,8)+line('M60 28L20 8M71 30L109 7',gold,4),
 goldfish:()=>path(coral,'M63 54C87 47 75 17 112 19Q94 30 112 40 111 55 86 58 111 60 108 85 93 76 88 93 67 88 63 54Z')+
  line('M77 54Q93 48 99 33M77 60Q94 65 96 77M79 66l8 18',cream,2.5)+
  path(red,'M33 41Q40 14 70 19L63 38M30 74Q31 96 62 91L56 76Z')+
  path(coral,'M9 56C13 26 57 15 78 55Q66 86 37 84 11 80 9 56Z')+
  fill(cream,'M11 60Q36 82 76 55 64 84 36 82 14 77 11 60Z')+
  oval(26,49,10,11,rice)+dot(24,48,6)+dot(22,46,2,white)+
  line('M11 60l6 1M39 39Q47 57 33 66',ink,1.9)+
  path(red,'M36 63Q48 56 62 70 45 79 36 63Z',1.8)+
  line('M50 39q6 5 0 10m9-6q6 5 0 10m-9-2 4 4',cream,2)+
  oval(11,33,4,4,mist,1.4)+oval(23,19,6,6,mist,1.4),
 lantern:()=>line('M44 20Q59-12 76 20',ink,3)+path(pine,'M40 14H80V26H40ZM42 84H78V98H42Z')+
  line('M48 19H72M49 93H70',gold,2)+
  path(red,'M44 23Q22 29 22 55T44 88H76Q98 81 98 55T76 23Z')+
  oval(55,54,25,30,coral,0)+
  many(7,i=>line(`M${24+Math.pow(i-3,2)} ${30+8*i}q${36-Math.pow(i-3,2)} ${8-i} ${72-2*Math.pow(i-3,2)} 0`,wine,1.45))+
  oval(60,55,19,20,cream,1.6)+
  many(5,i=>group(`rotate(${i*72} 60 55)`,oval(60,47,5,7,red,0)))+dot(60,55,3.6,gold)+
  line('M33 41l-3 9',cream,3)+glint(14,25,5)+glint(104,79,6)+line('M56 100l-3 6m7-6v7m4-7 3 6',red,2)
 }
 return art=>`<svg class="kt-food" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 110" aria-hidden="true" stroke-linecap="round" stroke-linejoin="round"><ellipse cx="60" cy="98" rx="42" ry="5" fill="#884324" opacity=".13"/>${(Object.hasOwn(pictures,art)?pictures[art]:pictures.store)()}</svg>`
})()
