(function(root){
'use strict';
var BANDS=[
{id:'4-5',label:'4–5 лет',min:4,max:5,cats:['Животные','Природа','Контуры','Формы','Лабиринты','Логика']},
{id:'6-7',label:'6–7 лет',min:6,max:7,cats:['Животные','Алфавит','Природа','Транспорт','Контуры','Лабиринты','Логика','Найди отличия']},
{id:'8-11',label:'8–11 лет',min:8,max:11,cats:['Животные','Природа','Транспорт','Узоры','Контуры','Лабиринты','Логика','Геометрия','Найди отличия']},
{id:'12-14',label:'12–14 лет',min:12,max:14,cats:['Животные','Природа','Архитектура','Узоры','Контуры','Лабиринты','Логика','Геометрия','Композиция']},
{id:'15-17',label:'15–17 лет',min:15,max:17,cats:['Природа','Архитектура','Узоры','Контуры','Лабиринты','Логика','Геометрия','Композиция']}
];
var WORDS={
'Животные':['Лисёнок','Сова','Котёнок','Медведь','Заяц','Ёжик','Бабочка','Дельфин','Жираф','Черепаха','Панда','Лошадь','Пингвин','Белка','Кит','Слон','Лев','Лягушка','Попугай','Олень'],
'Алфавит':['А — арбуз','Б — белка','В — велосипед','Г — гриб','Д — дом','Е — енот','Ё — ёж','Ж — жираф','З — зонт','И — игуана','К — кот','Л — лиса','М — мяч','Н — носорог','О — облако','П — петух','Р — рыба','С — солнце','Т — тигр','У — улитка','Ф — флаг','Х — хомяк','Ц — цапля','Ч — часы','Ш — шар','Щ — щука','Э — экскаватор','Ю — юла','Я — яблоко'],
'Природа':['Цветочная поляна','Лесная опушка','Морское дно','Горный пейзаж','Осенний парк','Зимний лес','Солнечный сад','Облака и радуга','Полевые цветы','Подводный мир','Пальмовые листья','Планета Земля'],
'Транспорт':['Паровоз','Парусник','Самолёт','Велосипед','Трактор','Воздушный шар','Подводная лодка','Грузовик','Ракета','Трамвай'],
'Контуры':['Обведи фигуру','Соедини точки','Дорисуй половину','Обведи по пунктиру','Найди внешний контур','Закончи силуэт'],
'Лабиринты':['Дорога домой','Путь к яблоку','Найди выход из замка','Помоги пчеле','Путь кораблика','Лесная тропинка','Дорога к финишу','Проведи мышку к сыру'],
'Логика':['Продолжи последовательность','Найди лишний предмет','Что изменилось?','Подбери пару','Восстанови порядок','Найди симметрию','Собери узор','Выбери недостающую фигуру'],
'Найди отличия':['Найди 5 отличий','Сравни две картинки','Найди спрятанные предметы'],
'Узоры':['Геометрический орнамент','Мандала из листьев','Симметричный узор','Морская мозаика','Звёздный орнамент'],
'Геометрия':['Круги и многоугольники','Симметричные фигуры','Геометрическая мозаика','Построй узор'],
'Архитектура':['Домики старого города','Мост через реку','Башня и площадь','Улица с перспективой'],
'Композиция':['Составь собственный орнамент','Симметрия в природе','Узор из повторяющихся форм']
};
function svgFor(cat,n){
 var k=n%8, shapes='';
 if(cat==='Лабиринты'){
  var walls=[]; for(var y=0;y<5;y++)for(var x=0;x<6;x++)if((x*3+y*5+n)%4===0)walls.push('<path d="M'+(20+x*24)+' '+(20+y*24)+'v18"/>');
  shapes='<rect x="14" y="14" width="172" height="172" rx="8"/>'+walls.join('')+'<circle cx="28" cy="28" r="5"/><path d="M160 160l18 18"/>';
 } else if(cat==='Алфавит'){
  var letter=(WORDS[cat][n%WORDS[cat].length]||'А').charAt(0);
  shapes='<text x="100" y="126" text-anchor="middle" font-size="108" font-weight="700" fill="none" stroke="#111" stroke-width="2">'+letter+'</text><path d="M35 158h130M35 170h130"/>';
 } else if(cat==='Логика'||cat==='Геометрия'||cat==='Узоры'){
  for(var i=0;i<8;i++){var x=100+Math.cos(i*Math.PI/4)*48,y=100+Math.sin(i*Math.PI/4)*48;shapes+='<circle cx="'+x+'" cy="'+y+'" r="'+(12+(i+k)%8)+'"/>';}
  shapes+='<path d="M100 28L172 100 100 172 28 100Z"/><circle cx="100" cy="100" r="24"/>';
 } else if(cat==='Контуры'){
  shapes='<path d="M100 24 C145 20 176 58 170 105 C165 150 140 178 100 178 C60 178 35 150 30 105 C24 58 55 20 100 24Z"/><path d="M100 24v154M30 105h140" stroke-dasharray="5 6"/>';
 } else if(cat==='Транспорт'){
  shapes='<path d="M35 125h130l-12-42H55zM48 125v20m100-20v20"/><circle cx="65" cy="148" r="12"/><circle cx="138" cy="148" r="12"/><path d="M70 83V55h48v28M118 65h20l14 18"/>';
 } else {
  shapes='<path d="M100 24 C88 45 60 48 53 73 C45 100 60 117 72 128 C80 148 87 166 100 178 C113 166 120 148 128 128 C140 117 155 100 147 73 C140 48 112 45 100 24Z"/><circle cx="100" cy="84" r="22"/><path d="M78 120q22 20 44 0M87 83h1m24 0h1"/>';
 }
 return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" role="img" aria-label="Чёрно-белый контур для раскрашивания"><rect x="4" y="4" width="192" height="192" rx="12" fill="white" stroke="#111" stroke-width="2"/><g fill="none" stroke="#111" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">'+shapes+'</g></svg>';
}
function bandForAge(age){return BANDS.find(function(b){return age>=b.min&&age<=b.max;})||BANDS[0];}
function items(band,batch){
 var list=[], cats=band.cats;
 for(var i=0;i<100;i++){
  var cat=cats[(i+batch*3)%cats.length], words=WORDS[cat]||['Творческое задание','Узор для раскрашивания'];
  var title=words[(i+batch*7)%words.length];
  list.push({id:band.id+'-'+batch+'-'+i,number:batch*100+i+1,category:cat,title:title+' · '+(batch+1)+'.'+(i+1),svg:svgFor(cat,i+batch*11)});
 }
 return list;
}
function progress(){try{return JSON.parse(localStorage.getItem('yz_coloring_progress_v1')||'{}')}catch(e){return {};}}
function save(p){localStorage.setItem('yz_coloring_progress_v1',JSON.stringify(p));}
function complete(id){var p=progress();p[id]=true;save(p);return p;}
function completed(items){var p=progress();return items.filter(function(x){return !!p[x.id]}).length;}
function batches(band){var p=progress(),n=0;while(n<100&&p[band.id+'-'+n+'-0'])n++;return Math.max(1,n+1);}
root.YZColoring={BANDS:BANDS,bandForAge:bandForAge,items:items,progress:progress,complete:complete,completed:completed,batches:batches};
})(typeof window!=='undefined'?window:this);
