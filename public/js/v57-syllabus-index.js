/* v57 · Syllabus index: lessons and subtopics, like the contents page of the textbook
   - State Board classes follow Samacheer Kalvi (Tamil Nadu textbooks); CBSE classes follow NCERT.
   - Each lesson has its subtopics (1.1, 1.2 …). Teachers tick subtopics as they teach them; when every subtopic of the
     lesson being taught is ticked, the lesson is marked finished.
   - Starter lists are a help to begin with: check them against this year's book and save them as the school's list. */
(function(){
const B=window.SYL_BOOKS||{};
const save=()=>{render(true);if(typeof queueFlush==="function")queueFlush();};
const gradeOf=c=>String(c).split("-")[0];
const boardLong=b=>b==="CBSE"?"CBSE · NCERT":"State Board · Samacheer Kalvi";
const today=()=>new Date().toLocaleDateString("en-IN",{day:"numeric",month:"short"});
/* starter: lessons, and subtopics where we have them. Index = lesson number - 1 */
const TN=(book,ch,sub)=>({book,ch,sub:sub||{}});
const ADD={
 "Matric|10|Mathematics":TN("Samacheer Kalvi · Mathematics, Standard 10",["Relations and Functions","Numbers and Sequences","Algebra","Geometry","Coordinate Geometry","Trigonometry","Mensuration","Statistics and Probability"],{
   0:["Ordered pair","Cartesian product","Relations","Functions","Representation of functions","Types of functions","Special cases of functions","Composition of functions"],
   1:["Euclid's division lemma","Euclid's division algorithm","Fundamental theorem of arithmetic","Modular arithmetic","Sequences","Arithmetic progression","Series","Geometric progression","Sum to n terms of a geometric progression","Special series"],
   2:["Simultaneous linear equations in three variables","GCD and LCM of polynomials","Rational expressions","Square root of polynomials","Quadratic equations","Graph of variations","Quadratic graphs","Matrices"],
   3:["Similarity","Thales theorem and angle bisector theorem","Pythagoras theorem","Circles and tangents","Concurrency theorems"],
   4:["Area of a triangle","Area of a quadrilateral","Inclination of a line","Straight line","General form of a straight line"],
   5:["Trigonometric identities","Heights and distances"],
   6:["Surface area","Volume","Volume and surface area of combined solids","Conversion of solids from one shape to another"],
   7:["Measures of dispersion","Coefficient of variation","Probability","Algebra of events","Addition theorem of probability"]}),
 "Matric|10|Science":TN("Samacheer Kalvi · Science, Standard 10",["Laws of Motion","Optics","Thermal Physics","Electricity","Acoustics","Nuclear Physics","Atoms and Molecules","Periodic Classification of Elements","Solutions","Types of Chemical Reactions","Carbon and its Compounds","Plant Anatomy and Plant Physiology","Structural Organisation of Animals","Transportation in Plants and Circulation in Animals","Nervous System","Plant and Animal Hormones","Reproduction in Plants and Animals","Genetics","Origin and Evolution of Life","Breeding and Biotechnology","Health and Diseases","Environmental Management","Visual Communication"],{
   0:["Mechanics","Inertia","Linear momentum","Newton's laws of motion","Moment of force","Gravitation","Mass and weight","Rocket propulsion"],
   1:["Refraction of light","Lenses","Power of a lens","The human eye","Defects of vision","Dispersion and scattering of light"],
   3:["Electric current","Electric potential and potential difference","Ohm's law","Resistors in series and in parallel","Heating effect of electric current","Electric power","Domestic electric circuits"]}),
 "Matric|10|Social Science":TN("Samacheer Kalvi · Social Science, Standard 10",["History: Outbreak of World War I and Its Aftermath","History: The World between two World Wars","History: World War II","History: The World after World War II","History: Social and Religious Reform Movements in the 19th Century","History: Early Revolts against British Rule in Tamil Nadu","History: Anti-Colonial Movements and the Birth of Nationalism","History: Nationalism – Gandhian Phase","History: Freedom Struggle in Tamil Nadu","History: Social Transformation in Tamil Nadu","Geography: India – Location, Relief and Drainage","Geography: Climate and Natural Vegetation of India","Geography: India – Agriculture","Geography: India – Resources and Industries","Geography: India – Population, Transport, Communication and Trade","Geography: Physical Geography of Tamil Nadu","Geography: Human Geography of Tamil Nadu","Civics: Indian Constitution","Civics: Central Government","Civics: State Government","Civics: India's Foreign Policy","Civics: India's International Relations","Economics: Gross Domestic Product and its Growth: an Introduction","Economics: Globalization and Trade","Economics: Food Security and Nutrition","Economics: Government and Taxes","Economics: Industrial Clusters in Tamil Nadu"]),
 "Matric|11|Physics":TN("Samacheer Kalvi · Physics, Standard 11 (Volumes 1 and 2)",["Nature of Physical World and Measurement","Kinematics","Laws of Motion","Work, Energy and Power","Motion of System of Particles and Rigid Bodies","Gravitation","Properties of Matter","Heat and Thermodynamics","Kinetic Theory of Gases","Oscillations","Waves"]),
 "Matric|11|Chemistry":TN("Samacheer Kalvi · Chemistry, Standard 11 (Volumes 1 and 2)",["Basic Concepts of Chemistry and Chemical Calculations","Quantum Mechanical Model of Atom","Periodic Classification of Elements","Hydrogen","Alkali and Alkaline Earth Metals","Gaseous State","Thermodynamics","Physical and Chemical Equilibrium","Solutions","Chemical Bonding","Fundamentals of Organic Chemistry","Basic Concepts of Organic Reactions","Hydrocarbons","Haloalkanes and Haloarenes","Environmental Chemistry"]),
 "Matric|11|Mathematics":TN("Samacheer Kalvi · Mathematics, Standard 11 (Volumes 1 and 2)",["Sets, Relations and Functions","Basic Algebra","Trigonometry","Combinatorics and Mathematical Induction","Binomial Theorem, Sequences and Series","Two Dimensional Analytical Geometry","Matrices and Determinants","Vector Algebra – I","Differential Calculus – Limits and Continuity","Differential Calculus – Differentiability and Methods of Differentiation","Integral Calculus","Introduction to Probability Theory"]),
 "Matric|12|Physics":TN("Samacheer Kalvi · Physics, Standard 12 (Volumes 1 and 2)",["Electrostatics","Current Electricity","Magnetism and Magnetic Effects of Electric Current","Electromagnetic Induction and Alternating Current","Electromagnetic Waves","Ray Optics","Wave Optics","Dual Nature of Radiation and Matter","Atomic and Nuclear Physics","Electronics and Communication","Recent Developments in Physics"],{
   0:["Coulomb's law","Electric field and electric field lines","Electric dipole and its properties","Electrostatic potential and potential energy","Gauss law and its applications","Electrostatics of conductors and dielectrics","Capacitors and capacitance","Distribution of charges in a conductor and action at points"],
   1:["Electric current","Ohm's law","Energy and power in electrical circuits","Electric cells and batteries","Kirchhoff's rules","Heating effect of electric current","Thermoelectric effect"]}),
 "Matric|12|Chemistry":TN("Samacheer Kalvi · Chemistry, Standard 12 (Volumes 1 and 2)",["Metallurgy","p-Block Elements – I","p-Block Elements – II","Transition and Inner Transition Elements","Coordination Chemistry","Solid State","Chemical Kinetics","Ionic Equilibrium","Electro Chemistry","Surface Chemistry","Hydroxy Compounds and Ethers","Carbonyl Compounds and Carboxylic Acids","Organic Nitrogen Compounds","Biomolecules","Chemistry in Everyday Life"],{
   0:["Occurrence of metals","Concentration of ores","Extraction of crude metal","Thermodynamic principle of metallurgy","Electrochemical principle of metallurgy","Refining process","Applications of metals"]}),
 "Matric|12|Mathematics":TN("Samacheer Kalvi · Mathematics, Standard 12 (Volumes 1 and 2)",["Applications of Matrices and Determinants","Complex Numbers","Theory of Equations","Inverse Trigonometric Functions","Two Dimensional Analytical Geometry – II","Applications of Vector Algebra","Applications of Differential Calculus","Differentials and Partial Derivatives","Applications of Integration","Ordinary Differential Equations","Probability Distributions","Discrete Mathematics"],{
   0:["Inverse of a non-singular square matrix","Elementary transformations of a matrix","Solving a system of linear equations","Consistency of a system of linear equations by rank method"],
   1:["Basic algebraic properties of complex numbers","Conjugate of a complex number","Modulus of a complex number","Geometry and locus of complex numbers","Polar and Euler form of a complex number","de Moivre's theorem and its applications"]}),
 "Matric|12|Computer Sc.":TN("Samacheer Kalvi · Computer Science, Standard 12",["Function","Data Abstraction","Scoping","Algorithmic Strategies","Python – Variables and Operators","Control Structures","Python Functions","Strings and String Manipulation","Lists, Tuples, Sets and Dictionary","Python Classes and Objects","Database Concepts","Structured Query Language (SQL)","Python and CSV Files","Importing C++ Programs in Python","Data Manipulation through SQL","Data Visualization using PyPlot"]),
 "Matric|12|Computer Applications":TN("Samacheer Kalvi · Computer Applications, Standard 12",["Multimedia and Desktop Publishing","Introduction to Database Management System","Introduction to Hypertext Pre-Processor (PHP)","PHP Function and Array","PHP Conditional Statements","Looping Structure","Forms and Files","Connecting PHP and MySQL","Introduction to Computer Networks","Network Examples and Protocols","Domain Name System","Network Cabling","Open Source Concepts","E-Commerce","Electronic Payment Systems","E-Commerce Security Systems","Electronic Data Interchange"]),
 "Matric|12|Botany":TN("Samacheer Kalvi · Bio-Botany, Standard 12",["Asexual and Sexual Reproduction in Plants","Classical Genetics","Chromosomal Basis of Inheritance","Principles and Processes of Biotechnology","Plant Tissue Culture","Principles of Ecology","Ecosystem","Environmental Issues","Plant Breeding","Economically Useful Plants and Entrepreneurial Botany"]),
 "Matric|12|Zoology":TN("Samacheer Kalvi · Bio-Zoology, Standard 12",["Reproduction in Organisms","Human Reproduction","Reproductive Health","Principles of Inheritance and Variation","Molecular Genetics","Evolution","Human Health and Diseases","Immunology","Microbes in Human Welfare","Applications of Biotechnology","Organisms and Populations","Biodiversity and its Conservation","Environmental Issues"]),
 "Matric|12|Accountancy":TN("Samacheer Kalvi · Accountancy, Standard 12",["Accounts from Incomplete Records","Accounts of Not-for-Profit Organisation","Accounts of Partnership Firms – Fundamentals","Goodwill in Partnership Accounts","Admission of a Partner","Retirement and Death of a Partner","Company Accounts","Financial Statement Analysis","Ratio Analysis","Computerised Accounting System – Tally"]),
 "Matric|12|Economics":TN("Samacheer Kalvi · Economics, Standard 12",["Introduction to Macro Economics","National Income","Theories of Employment and Income","Consumption and Investment Functions","Monetary Economics","Banking","International Economics","International Economic Organisations","Fiscal Economics","Environmental Economics","Economics of Development and Planning","Introduction to Statistical Methods and Econometrics"]),
 "Matric|10|Tamil":TN("தமிழ், பத்தாம் வகுப்பு (2025)",["இயல் 1: அமுதஊற்று (மொழி, மனிதம்)","இயல் 2: உயிரின் ஓசை (இயற்கை, சுற்றுச்சூழல், அறிவியல்)","இயல் 3: கூட்டாஞ்சோறு (பண்பாடு)","இயல் 4: மணற்கேணி (கல்வி)","இயல் 5: நிலா முற்றம் (கலை, அழகியல், புதுமை)","இயல் 6: விதை நெல் (நாகரிகம், நாடு, சமூகம்)","இயல் 7: பெருவழி (அறம், தத்துவம், சிந்தனை)"],{
   0:["கவிதைப்பேழை: அன்னை மொழியே","உரைநடை: பாவாணர் பார்வையில் தமிழ்ச்சொல் வளம்","கவிதைப்பேழை: காலக்கணிதம்","விரிவானம்: புயலிலே ஒரு தோணி","கற்கண்டு: சொல்"],
   1:["உரைநடை: கேட்கிறதா என் குரல்!","கவிதைப்பேழை: பரிபாடல்","கவிதைப்பேழை: மேகம்","விரிவானம்: பிரும்மம்","கற்கண்டு: தொகைநிலைத் தொடர்கள்"],
   2:["உரைநடை: விருந்து போற்றுதும்!","கவிதைப்பேழை: காசிக்காண்டம்","கவிதைப்பேழை: முத்துக்குமாரசாமி பிள்ளைத்தமிழ்","விரிவானம்: கோபல்லபுரத்து மக்கள்","கற்கண்டு: தொகாநிலைத் தொடர்கள்","திருக்குறள்"],
   3:["உரைநடை: மொழிபெயர்ப்புக் கல்வி","கவிதைப்பேழை: திருவிளையாடற் புராணம்","விரிவானம்: புதிய நம்பிக்கை","கற்கண்டு: இலக்கணம் – பொது"],
   4:["உரைநடை: பன்முகக் கலைஞர்","கவிதைப்பேழை: கம்பராமாயணம்","விரிவானம்: பாய்ச்சல்","கற்கண்டு: அகப்பொருள் இலக்கணம்","திருக்குறள்"],
   5:["உரைநடை: சிற்றகல் ஒளி","கவிதைப்பேழை: சிலப்பதிகாரம்","கவிதைப்பேழை: முத்தொள்ளாயிரம்","விரிவானம்: மங்கையராய்ப் பிறப்பதற்கே","கற்கண்டு: புறப்பொருள் இலக்கணம்"],
   6:["உரைநடை: சங்க இலக்கியத்தில் அறம்","கவிதைப்பேழை: தேம்பாவணி","கவிதைப்பேழை: அக்கறை","விரிவானம்: இராமானுசர் – நாடகம்","கற்கண்டு: பா வகை, அலகிடுதல்","திருக்குறள்"]}),
 "Matric|10|English":TN("Samacheer Kalvi · English, Standard 10 (2024)",["Unit 1: His First Flight · Life · The Tempest","Unit 2: The Night the Ghost Got In · The Grumble Family · Zigzag","Unit 3: Empowered Women Navigating the World · I am Every Woman · The Story of Mulan","Unit 4: The Attic · The Ant and the Cricket · The Aged Mother","Unit 5: Tech Bloomers · The Secret of the Machines · A Day in 2889 of an American Journalist","Unit 6: The Last Lesson · No Men Are Foreign · The Little Hero of Holland","Unit 7: The Dying Detective · The House on Elm Street · A Dilemma"],{
   0:["Prose: His First Flight","Poem: Life","Supplementary: The Tempest"],1:["Prose: The Night the Ghost Got In","Poem: The Grumble Family","Supplementary: Zigzag"],
   2:["Prose: Empowered Women Navigating the World","Poem: I am Every Woman","Supplementary: The Story of Mulan"],3:["Prose: The Attic","Poem: The Ant and the Cricket","Supplementary: The Aged Mother"],
   4:["Prose: Tech Bloomers","Poem: The Secret of the Machines","Supplementary: A Day in 2889 of an American Journalist"],5:["Prose: The Last Lesson","Poem: No Men Are Foreign","Supplementary: The Little Hero of Holland"],
   6:["Prose: The Dying Detective","Poem: The House on Elm Street","Supplementary: A Dilemma"]}),
};
/* Biology (Bio-Maths group) in the State Board is Bio-Botany and Bio-Zoology together */
ADD["Matric|12|Biology"]=TN("Samacheer Kalvi · Biology, Standard 12 (Bio-Botany and Bio-Zoology)",[...ADD["Matric|12|Botany"].ch.map(x=>"Botany: "+x),...ADD["Matric|12|Zoology"].ch.map(x=>"Zoology: "+x)]);
Object.entries(ADD).forEach(([k,v])=>{B[k]=Object.assign({},B[k],v);});
/* exercises at the end of each maths lesson (starter: check the numbers against this year's book) */
const exList=(counts,unit)=>{const o={};counts.forEach((n,i)=>{o[i]=[...Array(n)].map((_,j)=>"Exercise "+(i+1)+"."+(j+1));if(unit)o[i].push("Unit Exercise "+(i+1));});return o;};
B["Matric|10|Mathematics"].ex=exList([6,10,20,5,5,5,5,5],true);
if(B["CBSE|10|Mathematics"])B["CBSE|10|Mathematics"].ex=exList([2,2,3,3,4,3,2,3,1,2,1,2,3,1],false);
/* the question sections at the end of each lesson in the Samacheer Kalvi books */
const allL=(k,list)=>{const b=B[k];if(!b)return;b.ex={};b.ch.forEach((_,n)=>{b.ex[n]=list.slice();});};
allL("Matric|10|Science",["Choose the best answer","Fill in the blanks","True or false","Match the following","Assertion and reason","Answer briefly","Answer in detail"]);
allL("Matric|10|Social Science",["Choose the correct answer","Fill in the blanks","Match the following","Answer briefly","Answer in detail"]);
["11","12"].forEach(g=>{allL("Matric|"+g+"|Physics",["Multiple choice questions","Short answer questions","Long answer questions","Numerical problems","Conceptual questions"]);
  allL("Matric|"+g+"|Chemistry",["Choose the best answer","Answer the following questions"]);});
/* NCERT (CBSE): the section headings of each chapter become its subtopics */
const subsFor=(k,list)=>{const b=B[k];if(!b)return;b.sub={};list.forEach((l,n)=>{if(l&&l.length)b.sub[n]=l;});};
subsFor("CBSE|9|Mathematics",[["Irrational numbers","Real numbers and their decimal expansions","Operations on real numbers","Laws of exponents for real numbers"],
  ["Polynomials in one variable","Zeroes of a polynomial","Factorisation of polynomials","Algebraic identities"],
  ["Cartesian system"],["Linear equations","Solution of a linear equation"],["Euclid's definitions, axioms and postulates"],
  ["Basic terms and definitions","Intersecting and non-intersecting lines","Pairs of angles","Parallel lines and a transversal","Angle sum property of a triangle"],
  ["Congruence of triangles","Criteria for congruence of triangles","Some properties of a triangle","Some more criteria for congruence of triangles"],
  ["Properties of a parallelogram","The mid-point theorem"],
  ["Angle subtended by a chord at a point","Perpendicular from the centre to a chord","Equal chords and their distances from the centre","Angle subtended by an arc of a circle","Cyclic quadrilaterals"],
  ["Area of a triangle by Heron's formula"],["Surface area of a right circular cone","Surface area of a sphere","Volume of a right circular cone","Volume of a sphere"],
  ["Graphical representation of data"]]);
if(B["CBSE|9|Mathematics"])B["CBSE|9|Mathematics"].ex=exList([5,4,2,2,1,2,3,1,3,1,4,1],false);
subsFor("CBSE|10|Mathematics",[["The fundamental theorem of arithmetic","Revisiting irrational numbers"],
  ["Geometrical meaning of the zeroes of a polynomial","Relationship between zeroes and coefficients of a polynomial"],
  ["Pair of linear equations in two variables","Graphical method of solution","Substitution method","Elimination method"],
  ["Quadratic equations","Solution of a quadratic equation by factorisation","Nature of roots"],
  ["Arithmetic progressions","nth term of an AP","Sum of first n terms of an AP"],
  ["Similar figures","Similarity of triangles","Criteria for similarity of triangles"],["Distance formula","Section formula"],
  ["Trigonometric ratios","Trigonometric ratios of some specific angles","Trigonometric identities"],["Heights and distances"],
  ["Tangent to a circle","Number of tangents from a point on a circle"],["Areas of sector and segment of a circle"],
  ["Surface area of a combination of solids","Volume of a combination of solids"],["Mean of grouped data","Mode of grouped data","Median of grouped data"],
  ["Probability – a theoretical approach"]]);
/* NCERT question sections at the end of each chapter */
["9","10"].forEach(g=>{allL("CBSE|"+g+"|Science",["In-text questions","Exercises"]);allL("CBSE|"+g+"|Social Science",["Exercises"]);
  allL("CBSE|"+g+"|English",["Thinking about the text","Thinking about language","Writing"]);});
allL("CBSE|12|English",["Think as you read","Understanding the text","Talking about the text"]);
allL("CBSE|12|Physics",["Exercises"]);allL("CBSE|12|Chemistry",["Intext questions","Exercises"]);
const isExm=t=>/^(worked\s+)?example\b|^eg\.?\s*\d/i.test(String(t).trim());
const isEx=t=>/^(unit\s+)?exercise\b|^ex\.?\s*\d/i.test(String(t).trim());

/* lessons + subtopics for one class and subject */
const base=window.sylInfo;
window.sylInfo=function(c,s){const i=base(c,s),y=SYLLABUS[c+"|"+s]||{},bk=B[boardOf(c)+"|"+gradeOf(c)+"|"+s]||{};
  const subs=i.src==="school"?(y.subs||{}):i.src==="starter"?(bk.sub||{}):{};
  i.subs=i.chapters.map((_,n)=>Array.isArray(subs[n])?subs[n]:[]);
  i.subDone=y.subDone||{};
  const exs=i.src==="school"?(y.ex||{}):i.src==="starter"?(bk.ex||{}):{},exms=i.src==="school"?(y.exm||{}):i.src==="starter"?(bk.exm||{}):{};
  i.exm=i.chapters.map((_,n)=>Array.isArray(exms[n])?exms[n]:[]);i.exmDone=y.exmDone||{};
  i.ex=i.chapters.map((_,n)=>Array.isArray(exs[n])?exs[n]:[]);i.exDone=y.exDone||{};
  i.nEx=i.ex.reduce((a,l)=>a+l.length,0);
  i.nExDone=i.ex.reduce((a,l,n)=>a+(n<i.done?l.length:l.filter((_,j)=>(i.exDone[n]||[]).includes(j)).length),0);
  i.nSub=i.subs.reduce((a,l)=>a+l.length,0);
  i.nSubDone=i.subs.reduce((a,l,n)=>a+(n<i.done?l.length:l.filter((_,j)=>(i.subDone[n]||[]).includes(j)).length),0);
  return i;};
const canEdit=(c,s)=>S.role==="principal"||(S.role==="teacher"&&myPairs().some(([a,b])=>a===c&&b===s));

/* the contents page */
function indexHTML(i,ed){
  const tchr=typeof teacherFor==="function"&&typeof tname==="function"?tname(teacherFor(i.c,i.s)):"";
  return `<article class="sx-book">
    <header class="sx-cover"><div><span class="sx-board">${esc(boardLong(i.board))}</span><h2>${esc(i.s)}</h2><p>${esc(i.book||"Textbook not named yet")} · ${esc(cl(i.c))}${tchr?" · "+esc(tchr):""}</p></div>
      <div class="sx-prog"><b>${i.p}%</b><span>${i.done} of ${i.total} lessons${i.nSub?" · "+i.nSubDone+" of "+i.nSub+" subtopics":""}${i.nEx?" · "+i.nExDone+" of "+i.nEx+" exercises":""}</span><div class="meter t-${i.behind?"red":"green"}"><i style="width:${i.p}%"></i></div></div></header>
    ${i.src==="starter"?`<p class="sx-note">Starter list from the ${i.board==="CBSE"?"NCERT":"Samacheer Kalvi"} textbook. Check it against this year's book${ed?" and press <b>Edit lessons</b>, then Save, to make it the school's list":""}.</p>`:i.src==="none"?`<p class="sx-note">The lesson names are not added yet.${ed?" Press <b>Edit lessons</b> to type or paste them, with their subtopics.":""}</p>`:""}
    ${contentsHTML(i,ed)}
  </article>`;}
const KINDS=[["exm","Examples"],["ex","Exercises"]];
const doneOf=(i,kind,n,st)=>st==="done"?i[kind][n].map((_,j)=>j):(i[kind+"Done"]&&i[kind+"Done"][n])||[];
const isOpen=(i,n)=>{const v=S.ui["sxo:"+i.k+"#"+n];return v==null?n===i.done:!!v;};
const EMPTY=`<p class="sx-empty">Subtopics, examples and exercises are not added for this lesson yet. The admin adds them in <b>Syllabus → Edit</b>: a line for each, under the lesson.</p>`;
function contentsHTML(i,ed){return `<h3 class="sx-h">Contents</h3>
    <ol class="sx-toc">${i.chapters.map((t,n)=>{const st=n<i.done?"done":n===i.done?"now":"todo",subs=i.subs[n],dn=st==="done"?subs.map((_,j)=>j):(i.subDone[n]||[]);
      const tot=subs.length+i.exm[n].length+i.ex[n].length,got=dn.length+doneOf(i,"exm",n,st).length+doneOf(i,"ex",n,st).length,open=isOpen(i,n);
      const sum=[subs.length&&subs.length+" subtopic"+(subs.length===1?"":"s"),i.exm[n].length&&i.exm[n].length+" example"+(i.exm[n].length===1?"":"s"),i.ex[n].length&&i.ex[n].length+" exercise"+(i.ex[n].length===1?"":"s")].filter(Boolean).join(" · ");
      const head=`<span class="sx-no">${n+1}</span><span class="sx-t">${esc(t)}</span><span class="sx-dots" aria-hidden="true"></span><span class="sx-st">${st==="done"?"Finished"+(i.dates[n]?" · "+esc(i.dates[n]):""):st==="now"?"Teaching now":"—"}</span>`;
      return `<li class="sx-l ${st}${open?" open":""}">${true?`<button type="button" class="sx-row sx-tap" data-act="sxOpen" data-k="${i.k}" data-n="${n}" aria-expanded="${!!open}">${head}<span class="sx-chev" aria-hidden="true">${open?"▾":"▸"}</span></button>`:`<div class="sx-row">${head}</div>`}
        ${tot&&!open?`<div class="sx-lsum">${sum} · <b>${got} of ${tot} taught</b></div>`:""}
        ${open&&!tot?EMPTY:""}
        ${open&&subs.length?`<div class="sx-sec"><span class="sx-exh">Subtopics <small>${dn.length} of ${subs.length} taught</small></span><ol class="sx-subs">${subs.map((x,j)=>{const on=dn.includes(j);
          return `<li class="${on?"on":""}"><label><input type="checkbox"${on?" checked":""}${ed&&st!=="done"?` data-chg="sxTick" data-k="${i.k}" data-n="${n}" data-j="${j}"`:" disabled"} aria-label="${esc(x)}"><span class="sx-sn">${n+1}.${j+1}</span><span>${esc(x)}</span></label></li>`;}).join("")}</ol></div>`:""}
        ${open?KINDS.map(([kind,label])=>{const L=i[kind][n];if(!L.length)return "";const ed2=ed&&st!=="done",D=doneOf(i,kind,n,st),cnt=D.length;
          return `<div class="sx-ex" role="group" aria-label="${label} in lesson ${n+1}"><span class="sx-exh">${label} <small>${cnt} of ${L.length} taught</small></span>
            <div class="sx-chips">${L.map((x,j)=>{const on=D.includes(j);return `<button type="button" class="sx-chip${on?" on":""}${/^unit/i.test(x)?" unit":""}" aria-pressed="${on}"${ed2?` data-act="sxMark" data-kind="${kind}" data-k="${i.k}" data-n="${n}" data-j="${j}"`:" disabled"}>${on?"✓ ":""}${esc(x.replace(/^Exercise\s+/i,"Ex ").replace(/^Example\s+/i,"Eg "))}</button>`;}).join("")}
            ${ed2&&cnt<L.length?`<button type="button" class="sx-chip all" data-act="sxMark" data-kind="${kind}" data-all="1" data-k="${i.k}" data-n="${n}">Select all</button>`:""}</div></div>`;}).join(""):""}
        ${open&&ed&&st==="now"&&tot?`<div class="sx-act"><button type="button" class="btn sm primary" data-act="syl" data-k="${i.k}" data-d="1">Lesson ${n+1} finished</button>${n>0?`<button type="button" class="btn sm" data-act="syl" data-k="${i.k}" data-d="-1">Undo lesson ${n}</button>`:""}</div>`:""}
        ${ed&&!tot&&st==="now"&&open?`<div class="sx-act"><button type="button" class="btn sm primary" data-act="syl" data-k="${i.k}" data-d="1">Lesson ${n+1} finished</button>${n>0?`<button type="button" class="btn sm" data-act="syl" data-k="${i.k}" data-d="-1">Undo lesson ${n}</button>`:""}</div>`:""}
        ${ed&&st==="todo"&&open?`<div class="sx-act sx-catch"><button type="button" class="btn sm" data-act="syTo" data-k="${i.k}" data-n="${n}">Lessons 1–${n+1} finished</button><span class="sub">Already taught up to here? This marks lessons ${i.done+1}–${n+1} finished at once.</span></div>`:""}
        ${ed&&st==="done"&&n===i.done-1&&i.done===i.total?`<div class="sx-act"><button type="button" class="btn sm" data-act="syl" data-k="${i.k}" data-d="-1">Undo lesson ${n+1}</button></div>`:""}</li>`;}).join("")}</ol>`;}
window.sylIndexHTML=indexHTML;
ACT.sxOpen=d=>{const i=sylInfo(...d.k.split("|")),key="sxo:"+d.k+"#"+d.n;S.ui[key]=!isOpen(i,+d.n);render(true);};
if(typeof READ_ACTS!=="undefined")READ_ACTS.add("sxOpen");
/* a lesson is finished when every subtopic, example and exercise of it is taught */
function maybeFinish(c,s,y,i,n){const full=(kind,L)=>((y[kind]||{})[n]||[]).length>=L.length;
  if(n===i.done&&(i.subs[n].length||i.ex[n].length||i.exm[n].length)&&full("subDone",i.subs[n])&&full("exDone",i.ex[n])&&full("exmDone",i.exm[n])){y.done=i.done+1;y.dates=(y.dates||[]).slice(0,i.total);y.dates[n]=today();
    S.ui["sxo:"+c+"|"+s+"#"+(n+1)]=true;
    audit(`Syllabus ${cl(c)} ${s}: finished lesson ${n+1} (${i.chapters[n]})`,"Staff only");return "Lesson "+(n+1)+" finished · "+i.chapters[n];}return "";}
ACT.sxMark=d=>{const [c,s]=d.k.split("|");if(!canEdit(c,s))return;const kind=d.kind==="exm"?"exm":"ex",i=sylInfo(c,s),n=+d.n;
  const y=SYLLABUS[d.k]||(SYLLABUS[d.k]={done:i.done,total:i.total});y.done=i.done;y.total=i.total;
  const f=kind+"Done";y[f]=y[f]||{};const L=new Set(y[f][n]||[]);if(d.all)i[kind][n].forEach((_,j)=>L.add(j));else{const j=+d.j;L.has(j)?L.delete(j):L.add(j);}
  y[f][n]=[...L].sort((a,b)=>a-b);const msg=maybeFinish(c,s,y,i,n);if(msg)toast(msg);save();};
ACT.sxTick=(d,el)=>{const [c,s]=d.k.split("|");if(!canEdit(c,s))return;const i=sylInfo(c,s),n=+d.n,j=+d.j;
  const y=SYLLABUS[d.k]||(SYLLABUS[d.k]={done:i.done,total:i.total});
  /* store the count against this list, so an older count from a longer list isn't scaled again */
  y.done=i.done;y.total=i.total;
  y.subDone=y.subDone||{};const L=new Set(y.subDone[n]||[]);el.checked?L.add(j):L.delete(j);y.subDone[n]=[...L].sort((a,b)=>a-b);
  const msg=maybeFinish(c,s,y,i,n);
  if(msg)toast(msg);save();};

/* teacher: the chapter list of the open subject becomes the contents page with subtopics */
PAGES.tsyllabus.sub="Tick subtopics and exercises as you teach them. State Board: Samacheer Kalvi · CBSE: NCERT.";
{const ov=PAGES.tsyllabus.view;
  PAGES.tsyllabus.view=function(){const h=ov.apply(this,arguments);
    const pairs=window.sylPairs?sylPairs():myPairs();if(!pairs.length)return h;
    const ks=pairs.map(([c,s])=>c+"|"+s),k=ks.includes(S.ui.syK)?S.ui.syK:ks[0],[c,s]=k.split("|"),i=sylInfo(c,s);
    const re=/<ol class="sy-list">[\s\S]*?<\/ol>\s*<p class="sub" style="margin-bottom:0">[\s\S]*?<\/p>/;
    const idx=`<div class="sx-in">${contentsHTML(i,true)}<p class="sub sx-help">Tap a lesson to open it, then select the subtopics, examples and exercises you taught. When everything in a lesson is selected, the lesson is finished. ${i.src==="school"?"":"The lesson list is uploaded by the admin."}</p></div>`;
    return re.test(h)?h.replace(re,idx):h+idx;};}
ACT.sxPrint=()=>window.print();
/* principal and director: View opens the index */
ACT.sylView=d=>{const [c,s]=d.k.split("|"),i=sylInfo(c,s);openModal(()=>modalFrame(esc(s)+" · "+cl(c),indexHTML(i,false)),{wide:true});};
if(typeof READ_ACTS!=="undefined")READ_ACTS.add("sylView");

/* edit: lessons on their own lines, subtopics under them starting with "-" */
ACT.sylEdit=d=>{const [c,s]=d.k.split("|"),i=sylInfo(c,s);
  const same=CLASSES.filter(x=>x!==c&&boardOf(x)===i.board&&gradeOf(x)===gradeOf(c)&&SUBJECTS[x].includes(s));
  const text=i.named?i.chapters.map((t,n)=>t+(i.subs[n].length?"\n"+i.subs[n].map(x=>"  - "+x).join("\n"):"")+(i.exm[n].length?"\n"+i.exm[n].map(x=>"  - "+x).join("\n"):"")+(i.ex[n].length?"\n"+i.ex[n].map(x=>"  - "+x).join("\n"):"")).join("\n"):"";
  openModal(()=>modalFrame((i.named?"Edit lessons":"Add lessons")+" · "+esc(s)+" · "+cl(c),`<form data-form="sylSave" class="formgrid" id="sylForm"><input type="hidden" name="k" value="${i.k}">
    <div class="field full"><span class="flabel">${boardLong(i.board)}</span></div>
    <div class="field full"><label for="sylBook">Textbook</label><input id="sylBook" name="book" value="${esc(i.book)}" placeholder="${i.board==="CBSE"?"e.g. NCERT Science, Class 10":"e.g. Samacheer Kalvi · Science, Standard 10"}"></div>
    <div class="field full"><label for="sylCh">Lessons in teaching order. Put each subtopic under its lesson, starting with “-”. A line like “- Example 1.1” becomes an example and “- Exercise 1.1” an exercise</label>
      <textarea id="sylCh" name="chapters" rows="16" required class="sx-ta" placeholder="Relations and Functions&#10;  - Ordered pair&#10;  - Cartesian product&#10;Numbers and Sequences&#10;  - Euclid's division lemma">${esc(text)}</textarea>
      <span class="sub">Or fill the lessons from a file: <label class="btn sm" style="margin-left:4px">Excel, CSV or PDF<input type="file" class="vh" accept=".xlsx,.xls,.csv,.ods,.pdf" data-chg="sylFile"></label></span></div>
    ${same.length?`<label class="field full row c" style="gap:8px"><input type="checkbox" name="all" checked> Also use for ${same.map(cl).join(", ")} (${i.board==="CBSE"?"CBSE":"State Board"})</label>`:""}
    <div class="field full row" style="gap:8px"><button class="btn primary">Save the list</button><button type="button" class="btn" data-act="closeModal">Cancel</button></div></form>`),{wide:true});};
{const os=FORM.sylSave;
  FORM.sylSave=(d,f,e)=>{const lines=String(d.chapters||"").split(/\r?\n/);const lessons=[],subs={},ex={},exm={};
    for(const raw of lines){if(!raw.trim())continue;const isSub=/^\s*[-•*–]\s*/.test(raw)||(/^\s{2,}\S/.test(raw)&&lessons.length);
      const t=raw.replace(/^\s*[-•*–]\s*/,"").replace(/^\s*\d+(\.\d+)+\s*/,"").trim();if(!t)continue;
      if(isSub&&lessons.length){const o=isExm(t)?exm:isEx(t)?ex:subs;(o[lessons.length-1]=o[lessons.length-1]||[]).push(t.slice(0,200));}else lessons.push(t);}
    if(!lessons.length){toast("Add at least one lesson");return;}
    const [c,s]=d.k.split("|"),b=boardOf(c);
    /* what each class showed before, so selections stay for any lesson whose items didn't change */
    const same=CLASSES.filter(x=>boardOf(x)===b&&gradeOf(x)===gradeOf(c)&&(SUBJECTS[x]||[]).includes(s)),prev={};same.forEach(x=>{prev[x]=sylInfo(x,s);});
    os(Object.assign({},d,{chapters:lessons.join("\n")}),f,e);
    const key=JSON.stringify(lessons);
    same.forEach(x=>{const y=SYLLABUS[x+"|"+s],P=prev[x];if(!y||JSON.stringify(y.chapters)!==key)return;
      [["subs","subDone",subs],["ex","exDone",ex],["exm","exmDone",exm]].forEach(([f2,fd,nw])=>{const old=P[f2]||[],keep={};
        lessons.forEach((t,n)=>{const o=P.chapters.indexOf(t);if(o<0)return;const was=(P[fd]||{})[o];
          if(was&&JSON.stringify(old[o]||[])===JSON.stringify(nw[n]||[]))keep[n]=was;});
        y[f2]=nw;y[fd]=keep;});});
    save();};}
})();
