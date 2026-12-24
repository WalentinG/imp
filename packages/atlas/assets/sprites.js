'use strict';
// Реестр спрайтов. Таблица — assets/sprites.json; сборка кладёт её вместе с картинками в spriteTable.
// sprite[имя] — запись таблицы с полем image; spriteOf[id] — она же по номеру variant из генератора;
// buildingSprite[тип] или [тип/руда] — домик ресурса этой клетки.
const sprite={},spriteOf=[],buildingSprite={};
function registerSprites(table){
 for(const row of table){
  const s=sprite[row.name]={...row};
  if(s.id!==undefined)spriteOf[s.id]=s;
  if(s.type){s.cast='building';buildingSprite[s.ore?s.type+'/'+s.ore:s.type]=s}
 }
}
async function decodeImage(row){
 const img=new Image();img.src=row.url;await img.decode();return img;
}
async function loadSprites(){
 registerSprites(spriteTable);
 await Promise.all(spriteTable.map(async row=>{if(row.url)sprite[row.name].image=await decodeImage(row)}));
}
// Спрайт объекта мира: номер variant из генератора или имя из таблицы.
const spriteFor=variant=>typeof variant==='string'?sprite[variant]:spriteOf[variant];
