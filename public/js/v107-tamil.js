/* v107 · Parent portal in Tamil
   A "தமிழ் / English" button in the top bar (parent logins only). The choice is kept on the phone (localStorage vv_lang).
   When Tamil is on, every fixed label, heading, button, placeholder and message of the parent portal is shown in Tamil:
     1. exact phrases (DICT), 2. phrases joined by " · " are translated part by part, 3. patterns with names and numbers (PAT),
     4. dates (weekday and month names).
   Names, numbers, admission numbers and what the school typed stay as they are, except circulars: their subject and text
   are translated by the server (POST /api/tamil, Gemini) and remembered.
   It works on the page after it is drawn (a MutationObserver), so every page and pop-up is covered without changing them.
   The Teacher feedback page has its own Tamil (v53); it follows this choice. */
(function(){
const KEY="vv_lang",FBKEY="vv_fb_lang";
const lang=()=>{try{return localStorage.getItem(KEY)==="ta"?"ta":"en";}catch(e){return "en";}};
const isPar=()=>typeof S!=="undefined"&&S.role==="student"&&!!S.parent;
const on=()=>isPar()&&lang()==="ta";

/* ---------------- words and phrases ---------------- */
const DICT={
/* menu and shell */
"Home":"முகப்பு","Attendance":"வருகை","Results":"தேர்வு முடிவுகள்","Teacher feedback":"ஆசிரியர் கருத்து","Exam timetable":"தேர்வு அட்டவணை",
"School bus":"பள்ளிப் பேருந்து","Bus":"பேருந்து","Hostel":"விடுதி","Notices and consent":"அறிவிப்புகள் மற்றும் ஒப்புதல்","Notices":"அறிவிப்புகள்",
"Chat with teacher":"ஆசிரியருடன் உரையாடல்","Chat":"உரையாடல்","Feedback":"கருத்து","Exams":"தேர்வுகள்","Profile":"சுயவிவரம்",
"All pages":"அனைத்துப் பக்கங்கள்","Parent":"பெற்றோர்","Parent view":"பெற்றோர் பார்வை","Saved":"சேமிக்கப்பட்டது","Saving…":"சேமிக்கிறது…",
"More":"மேலும்","Open menu":"பட்டியலைத் திற","Close menu":"பட்டியலை மூடு","My profile":"என் சுயவிவரம்","Dark mode":"இருண்ட தோற்றம்",
"Dark mode: off":"இருண்ட தோற்றம்: அணைப்பு","Dark mode: on":"இருண்ட தோற்றம்: இயக்கம்","Pages":"பக்கங்கள்","Quick pages":"விரைவுப் பக்கங்கள்",
"Saved on the school server":"பள்ளி சேவையகத்தில் சேமிக்கப்பட்டது","Choose a child":"குழந்தையைத் தேர்ந்தெடுக்கவும்","Log out":"வெளியேறு",
"Offline":"இணைப்பு இல்லை","No connection":"இணைப்பு இல்லை","Not connected to the school server":"பள்ளி சேவையகத்துடன் இணைக்கப்படவில்லை",
"your change will be saved when the server is back":"சேவையகம் திரும்பியதும் உங்கள் மாற்றம் சேமிக்கப்படும்","Loading…":"ஏற்றுகிறது…",
"Close":"மூடு","Cancel":"ரத்து செய்","Save":"சேமி","Save changes":"மாற்றங்களைச் சேமி","Send":"அனுப்பு","Change":"மாற்று","Edit":"திருத்து","Back":"பின்செல்",
"Yes":"ஆம்","No":"இல்லை","OK":"சரி","Done":"முடிந்தது","Open":"திற","View":"பார்","Download":"பதிவிறக்கு","Print":"அச்சிடு","Search":"தேடு",
/* home */
"Present":"வந்துள்ளார்","Absent":"வரவில்லை","Late":"தாமதம்","Holiday":"விடுமுறை","Leave":"விடுப்பு","Not marked yet":"இன்னும் பதிவு செய்யப்படவில்லை",
"Bus not chosen yet":"பேருந்து இன்னும் தேர்வு செய்யப்படவில்லை","ask the school office":"பள்ளி அலுவலகத்தைக் கேளுங்கள்","Homework":"வீட்டுப்பாடம்","all done":"அனைத்தும் முடிந்தது",
"Today":"இன்று","today":"இன்று","Yesterday":"நேற்று","yesterday":"நேற்று","Tomorrow":"நாளை","Period":"பாடவேளை","Time":"நேரம்","Subject":"பாடம்","Teacher":"ஆசிரியர்",
"Library":"நூலகம்","Coming up":"வரவிருப்பவை","Circular":"சுற்றறிக்கை","Circulars":"சுற்றறிக்கைகள்","Faculty and parents":"ஆசிரியர்கள் மற்றும் பெற்றோர்",
"Events":"நிகழ்வுகள்","Event":"நிகழ்வு","Everyone":"அனைவருக்கும்","All parents":"அனைத்துப் பெற்றோர்","Parents":"பெற்றோர்","On board":"பேருந்தில் உள்ளார்",
"Answer":"பதிலளி","Lunch":"மதிய உணவு","Break":"இடைவேளை","Free":"ஓய்வு","Assembly":"காலை வழிபாடு",
"your consent is needed":"உங்கள் ஒப்புதல் தேவை","Victory wall":"வெற்றிச் சுவர்","Congratulate":"வாழ்த்து","Congratulations":"வாழ்த்துகள்",
/* subjects */
"English":"ஆங்கிலம்","Tamil":"தமிழ்","Hindi":"இந்தி","Mathematics":"கணிதம்","Maths":"கணிதம்","Science":"அறிவியல்","Social Science":"சமூக அறிவியல்",
"Social Studies":"சமூக அறிவியல்","Physics":"இயற்பியல்","Chemistry":"வேதியியல்","Biology":"உயிரியல்","Botany":"தாவரவியல்","Zoology":"விலங்கியல்",
"Computer Sc.":"கணினி அறிவியல்","Computer Science":"கணினி அறிவியல்","Computer":"கணினி","Computer Applications":"கணினிப் பயன்பாடுகள்","EVS":"சுற்றுச்சூழல் அறிவியல்",
"Games":"விளையாட்டு","Physical Education":"உடற்கல்வி","P.E.":"உடற்கல்வி","Art":"ஓவியம்","Drawing":"ஓவியம்","Music":"இசை","Yoga":"யோகா","Dance":"நடனம்",
"Accountancy":"கணக்குப் பதிவியல்","Business Studies":"வணிகவியல்","Commerce":"வணிகவியல்","Economics":"பொருளியல்","History":"வரலாறு",
"Political Science":"அரசியல் அறிவியல்","Geography":"புவியியல்","Psychology":"உளவியல்","French":"பிரெஞ்சு","Sanskrit":"சமஸ்கிருதம்","Kannada":"கன்னடம்",
"Malayalam":"மலையாளம்","Telugu":"தெலுங்கு","Moral Science":"நீதிபோதனை","General Knowledge":"பொது அறிவு","GK":"பொது அறிவு","Value Education":"விழுமியக் கல்வி",
/* attendance */
"Day by day. You get a message the same morning if your child is absent.":"நாள்தோறும் வருகை. உங்கள் குழந்தை வராத நாளில் அன்று காலையே உங்களுக்குச் செய்தி வரும்.",
"Forenoon (FN)":"முற்பகல் (FN)","Afternoon (AN)":"பிற்பகல் (AN)","Forenoon":"முற்பகல்","Afternoon":"பிற்பகல்","present":"வந்துள்ளார்","absent":"வரவில்லை","late":"தாமதம்",
"not marked yet":"இன்னும் பதிவு செய்யப்படவில்லை","Term attendance":"பருவ வருகை","meets the 75% rule":"75% விதியைப் பூர்த்தி செய்கிறது",
"below the 75% rule":"75% விதிக்குக் குறைவு","days":"நாட்கள்","day":"நாள்","three late marks count as one absence":"மூன்று தாமதங்கள் ஒரு வராத நாளாகக் கணக்கிடப்படும்",
/* results */
"Results and report card":"தேர்வு முடிவுகள் மற்றும் மதிப்பெண் அட்டை",
"Marks out of 100 with CBSE grades. The QR code proves the report card is real.":"100-க்கு மதிப்பெண்கள், CBSE தரநிலைகளுடன். மதிப்பெண் அட்டை உண்மையானது என்பதை QR குறியீடு உறுதிப்படுத்துகிறது.",
"Progress Report Card":"முன்னேற்ற அறிக்கை அட்டை","CBSE format":"CBSE வடிவம்","State Board format":"மாநில வாரிய வடிவம்","Scholastic":"கல்விசார் மதிப்பீடு",
"Half-yr /80":"அரையாண்டு /80","UT-1 /20":"UT‑1 /20","UT-2 /20":"UT‑2 /20","Half-yr":"அரையாண்டு","Total":"மொத்தம்","Grade":"தரம்","Level":"நிலை","Marks":"மதிப்பெண்கள்","Max":"அதிகபட்சம்","Out of":"மொத்தம்",
"Developing":"வளர்ந்து வருகிறது","Proficient":"திறமையானவர்","Advanced":"மேம்பட்டவர்","Beginning":"தொடக்க நிலை","Overall":"ஒட்டுமொத்தம்",
"meets the 75% board rule":"75% வாரிய விதியைப் பூர்த்தி செய்கிறது","below the 75% board rule":"75% வாரிய விதிக்குக் குறைவு",
"Class teacher remark (suggested, edited by teacher)":"வகுப்பு ஆசிரியர் குறிப்பு (பரிந்துரை, ஆசிரியர் திருத்தியது)","Class teacher remark":"வகுப்பு ஆசிரியர் குறிப்பு",
"Skills and activities":"திறன்கள் மற்றும் செயல்பாடுகள்","Collaboration":"கூட்டுழைப்பு","Creativity":"படைப்பாற்றல்","Critical thinking":"ஆய்ந்தறியும் சிந்தனை",
"Communication":"தகவல் தொடர்பு","Self-management":"சுய மேலாண்மை","Sports & fitness":"விளையாட்டு மற்றும் உடல்நலம்","Rated by the class teacher":"வகுப்பு ஆசிரியர் மதிப்பிட்டது",
"Progress across tests":"தேர்வுகளில் முன்னேற்றம்","Scan to verify":"சரிபார்க்க ஸ்கேன் செய்யவும்","sample":"மாதிரி","Print or save as PDF":"அச்சிடவும் அல்லது PDF ஆகச் சேமிக்கவும்",
"Not published yet":"இன்னும் வெளியிடப்படவில்லை","Class tests":"வகுப்புத் தேர்வுகள்","Class test":"வகுப்புத் தேர்வு",
"Class test marks appear here when a teacher publishes them.":"ஆசிரியர் வெளியிடும்போது வகுப்புத் தேர்வு மதிப்பெண்கள் இங்கே தோன்றும்.",
"Verification code":"சரிபார்ப்புக் குறியீடு","Report card":"மதிப்பெண் அட்டை","Made by the system from marks entered once":"ஒருமுறை பதிவிட்ட மதிப்பெண்களிலிருந்து கணினி உருவாக்கியது",
"Share to parent app":"பெற்றோர் செயலிக்குப் பகிர்","Pass":"தேர்ச்சி","Fail":"தோல்வி","Rank":"தரவரிசை","Half-yearly":"அரையாண்டுத் தேர்வு","Annual":"ஆண்டுத் தேர்வு",
"Annual exam":"ஆண்டுத் தேர்வு","Quarterly":"காலாண்டுத் தேர்வு","Quarterly exam":"காலாண்டுத் தேர்வு","Half-yearly exam":"அரையாண்டுத் தேர்வு",
/* exam timetable */
"Dates and sessions of your child's exams.":"உங்கள் குழந்தையின் தேர்வுகளின் தேதிகள் மற்றும் அமர்வுகள்.","Date":"தேதி","Session":"அமர்வு","Paper":"தாள்",
"Hall and seat":"தேர்வு அறை மற்றும் இருக்கை","Hall":"தேர்வு அறை","Seat":"இருக்கை","No exam timetable yet":"இன்னும் தேர்வு அட்டவணை இல்லை",
/* hostel */
"Your child's room, the hostel roll call and outpasses.":"உங்கள் குழந்தையின் அறை, விடுதி வருகைப் பதிவு மற்றும் வெளியே செல்லும் அனுமதிகள்.",
"Room":"அறை","Boys hostel":"ஆண்கள் விடுதி","Girls hostel":"பெண்கள் விடுதி","Last roll call":"கடைசி வருகைப் பதிவு","Warden":"விடுதிக் காப்பாளர்",
"call for anything urgent":"அவசரத் தேவைக்கு அழைக்கவும்","Ask for an outpass":"வெளியே செல்ல அனுமதி கேளுங்கள்","Student":"மாணவர்","Going to":"செல்லும் இடம்",
"With (who takes them)":"உடன் (அழைத்துச் செல்பவர்)","Leaves on":"புறப்படும் நாள்","Back by":"திரும்பும் நாள்","Reason":"காரணம்","Ask the warden":"காப்பாளரிடம் கேளுங்கள்",
"Outpasses":"வெளியே செல்லும் அனுமதிகள்","Outpass":"வெளியே செல்லும் அனுமதி","No outpasses yet.":"இன்னும் அனுமதிகள் இல்லை.","e.g. Home, Karur":"எ.கா. வீடு, கரூர்",
"e.g. Father":"எ.கா. தந்தை","e.g. Weekend at home":"எ.கா. வார இறுதியில் வீட்டில்","Pending":"நிலுவையில்","Waiting":"காத்திருக்கிறது","Approved":"அனுமதிக்கப்பட்டது",
"Not approved":"அனுமதிக்கப்படவில்லை","Rejected":"நிராகரிக்கப்பட்டது","Out":"வெளியே","Back in hostel":"விடுதிக்குத் திரும்பினார்","Returned":"திரும்பினார்","Status":"நிலை",
"Sent to the warden":"காப்பாளருக்கு அனுப்பப்பட்டது","Give a reason":"காரணத்தைக் கூறவும்","Fill in all three":"மூன்றையும் நிரப்பவும்",
"Not in the hostel":"விடுதியில் இல்லை",
/* notices */
"Circulars for your child's class and bus, and permission for trips and events.":"உங்கள் குழந்தையின் வகுப்பு மற்றும் பேருந்துக்கான சுற்றறிக்கைகள், சுற்றுலா மற்றும் நிகழ்வுகளுக்கான அனுமதி.",
"Events and permission":"நிகழ்வுகள் மற்றும் அனுமதி","Your answer":"உங்கள் பதில்","Consent given":"ஒப்புதல் அளிக்கப்பட்டது","Declined":"மறுக்கப்பட்டது",
"I agree":"நான் ஒப்புக்கொள்கிறேன்","Mark read":"படித்ததாகக் குறி","Read":"படித்தது","General":"பொது","Consent recorded":"ஒப்புதல் பதிவு செய்யப்பட்டது",
"Recorded: you declined":"பதிவு செய்யப்பட்டது: நீங்கள் மறுத்தீர்கள்","Staff meeting":"ஆசிரியர் கூட்டம்","Parent meeting":"பெற்றோர் கூட்டம்","Exam":"தேர்வு",
"Holiday notice":"விடுமுறை அறிவிப்பு","Fees":"கட்டணம்","Transport":"போக்குவரத்து","Sports":"விளையாட்டு",
/* chat */
"Chat with the class teacher":"வகுப்பு ஆசிரியருடன் உரையாடல்","Messages are saved, and the teacher answers during school hours.":"செய்திகள் சேமிக்கப்படும்; ஆசிரியர் பள்ளி நேரத்தில் பதிலளிப்பார்.",
"Message":"செய்தி","Write a message":"செய்தி எழுதுங்கள்","Type a message":"செய்தியைத் தட்டச்சு செய்யவும்",
/* bus */
"Your child's bus, stop, driver and attendant. Live tracking is coming soon.":"உங்கள் குழந்தையின் பேருந்து, நிறுத்தம், ஓட்டுநர் மற்றும் உதவியாளர். நேரடி கண்காணிப்பு விரைவில் வருகிறது.",
"Coming soon":"விரைவில்","Live tracking is locked":"நேரடி கண்காணிப்பு பூட்டப்பட்டுள்ளது",
"It will be switched on once GPS devices are fitted on the buses.":"பேருந்துகளில் GPS கருவிகள் பொருத்தப்பட்டதும் இது இயக்கப்படும்.",
"Reached school":"பள்ளியை அடைந்தது","Home stop":"வீட்டு நிறுத்தம்","Boarded":"ஏறினார்","Not boarded":"ஏறவில்லை","Afternoon drop":"மாலை இறக்குதல்","Morning pickup":"காலை ஏற்றுதல்",
"Attendant":"உதவியாளர்","Driver":"ஓட்டுநர்","Call attendant":"உதவியாளரை அழை","Call driver":"ஓட்டுநரை அழை","Boarding alerts":"ஏறும் எச்சரிக்கைகள்","Stop":"நிறுத்தம்","Route":"வழித்தடம்",
"You get an app message when your child gets on and off the bus. Live bus tracking will be switched on soon.":"உங்கள் குழந்தை பேருந்தில் ஏறும்போதும் இறங்கும்போதும் செயலியில் செய்தி வரும். நேரடி பேருந்து கண்காணிப்பு விரைவில் இயக்கப்படும்.",
/* profile */
"Your details and app settings.":"உங்கள் விவரங்கள் மற்றும் செயலி அமைப்புகள்.","Family account":"குடும்பக் கணக்கு","✎ Edit profile":"✎ சுயவிவரத்தைத் திருத்து",
"Edit profile":"சுயவிவரத்தைத் திருத்து","My children":"என் குழந்தைகள்","Contact":"தொடர்பு","Father":"தந்தை","Mother":"தாய்","Guardian":"பாதுகாவலர்","Phone":"தொலைபேசி",
"Other phone":"மற்றொரு தொலைபேசி","Email":"மின்னஞ்சல்","Not added":"சேர்க்கப்படவில்லை","Home address":"வீட்டு முகவரி","Address":"முகவரி","Settings":"அமைப்புகள்",
"Off":"அணைப்பு","On":"இயக்கம்","Password":"கடவுச்சொல்","Kept safely on the school server":"பள்ளி சேவையகத்தில் பாதுகாப்பாக வைக்கப்பட்டுள்ளது",
"App and notifications":"செயலி மற்றும் அறிவிப்புகள்","Notifications":"அறிவிப்புகள்","Turn on notifications":"அறிவிப்புகளை இயக்கு","Get the app":"செயலியைப் பெறுக",
"Change photo":"புகைப்படத்தை மாற்று","Upload profile photo":"சுயவிவரப் புகைப்படத்தைப் பதிவேற்று","Contact details for your family account":"உங்கள் குடும்பக் கணக்கின் தொடர்பு விவரங்கள்",
"Father's name":"தந்தையின் பெயர்","Mother's name":"தாயின் பெயர்","Phone (used for SMS and app login alerts)":"தொலைபேசி (SMS மற்றும் உள்நுழைவு எச்சரிக்கைகளுக்கு)",
"These details are shared with the class teacher and the front office.":"இந்த விவரங்கள் வகுப்பு ஆசிரியர் மற்றும் அலுவலகத்துடன் பகிரப்படும்.",
"Change password":"கடவுச்சொல்லை மாற்று","Current password":"தற்போதைய கடவுச்சொல்","New password":"புதிய கடவுச்சொல்","At least 8 characters":"குறைந்தது 8 எழுத்துகள்",
"New password again":"புதிய கடவுச்சொல் மீண்டும்","Password changed":"கடவுச்சொல் மாற்றப்பட்டது","The two new passwords are not the same":"இரண்டு புதிய கடவுச்சொற்களும் ஒன்றாக இல்லை",
"Use at least 8 characters":"குறைந்தது 8 எழுத்துகளைப் பயன்படுத்தவும்","Choose a photo":"புகைப்படத்தைத் தேர்ந்தெடுக்கவும்","The photo is too big":"புகைப்படம் மிகப் பெரியது",
"Couldn't read the photo":"புகைப்படத்தைப் படிக்க முடியவில்லை","Couldn't read the photo. Try a JPG or PNG.":"புகைப்படத்தைப் படிக்க முடியவில்லை. JPG அல்லது PNG முயற்சிக்கவும்.",
"Show":"காட்டு","Hide":"மறை","Show password":"கடவுச்சொல்லைக் காட்டு","Hide password":"கடவுச்சொல்லை மறை",
/* notifications banner and prompts */
"Turn on school notifications":"பள்ளி அறிவிப்புகளை இயக்குங்கள்","Get school notifications":"பள்ளி அறிவிப்புகளைப் பெறுங்கள்","Turn on":"இயக்கு","How":"எப்படி","Later":"பிறகு","Continue for now":"இப்போதைக்குத் தொடர்க",
"Get attendance, homework, results and circulars on this phone, even when the app is closed.":"செயலி மூடியிருந்தாலும் வருகை, வீட்டுப்பாடம், தேர்வு முடிவுகள் மற்றும் சுற்றறிக்கைகளை இந்தத் தொலைபேசியில் பெறுங்கள்.",
"On iPhone, add the app to your home screen first, then turn on notifications.":"iPhone-இல் முதலில் செயலியை முகப்புத் திரையில் சேர்த்து, பின்னர் அறிவிப்புகளை இயக்குங்கள்.",
"Notifications are blocked for this site. Allow them in the browser's site settings.":"இந்தத் தளத்திற்கு அறிவிப்புகள் தடுக்கப்பட்டுள்ளன. உலாவியின் தள அமைப்புகளில் அனுமதியுங்கள்.",
"The school sends attendance, homework, results, circulars and approvals as notifications. They are needed to use the app.":"பள்ளி வருகை, வீட்டுப்பாடம், தேர்வு முடிவுகள், சுற்றறிக்கைகள் மற்றும் அனுமதிகளை அறிவிப்புகளாக அனுப்புகிறது. செயலியைப் பயன்படுத்த அவை தேவை.",
"Notifications are on for this phone":"இந்தத் தொலைபேசிக்கு அறிவிப்புகள் இயக்கப்பட்டுள்ளன",
"Notifications were not allowed. Tap the button again and choose Allow.":"அறிவிப்புகள் அனுமதிக்கப்படவில்லை. பொத்தானை மீண்டும் தட்டி 'அனுமதி' என்பதைத் தேர்ந்தெடுக்கவும்.",
"Notifications are blocked. Allow them in the phone's Settings for this app.":"அறிவிப்புகள் தடுக்கப்பட்டுள்ளன. தொலைபேசி அமைப்புகளில் இந்தச் செயலிக்கு அனுமதியுங்கள்.",
"This browser cannot show notifications. Use the Vidyaa Vikas app or Chrome.":"இந்த உலாவியால் அறிவிப்புகளைக் காட்ட முடியாது. Vidyaa Vikas செயலி அல்லது Chrome பயன்படுத்தவும்.",
"Add to Home Screen":"முகப்புத் திரையில் சேர்","Check again":"மீண்டும் சரிபார்",
/* feedback page (when it shows English) */
"Feedback from the class teacher":"வகுப்பு ஆசிரியரின் கருத்து","Language / மொழி":"மொழி",
/* victory wall */
"👏 Congratulations sent":"👏 வாழ்த்து அனுப்பப்பட்டது",
/* empty states */
"No messages yet.":"இதுவரை செய்திகள் இல்லை.","Nothing yet":"இதுவரை எதுவும் இல்லை","No homework":"வீட்டுப்பாடம் இல்லை","No circulars yet.":"இதுவரை சுற்றறிக்கைகள் இல்லை.",
};
const MON={January:"ஜனவரி",February:"பிப்ரவரி",March:"மார்ச்",April:"ஏப்ரல்",May:"மே",June:"ஜூன்",July:"ஜூலை",August:"ஆகஸ்ட்",September:"செப்டம்பர்",October:"அக்டோபர்",November:"நவம்பர்",December:"டிசம்பர்",
  Jan:"ஜன.",Feb:"பிப்.",Mar:"மார்.",Apr:"ஏப்.",Jun:"ஜூன்",Jul:"ஜூலை",Aug:"ஆக.",Sep:"செப்.",Sept:"செப்.",Oct:"அக்.",Nov:"நவ.",Dec:"டிச."};
const DAY={Monday:"திங்கள்",Tuesday:"செவ்வாய்",Wednesday:"புதன்",Thursday:"வியாழன்",Friday:"வெள்ளி",Saturday:"சனி",Sunday:"ஞாயிறு",
  Mon:"திங்.",Tue:"செவ்.",Wed:"புத.",Thu:"வியா.",Fri:"வெள்.",Sat:"சனி",Sun:"ஞாயி."};
const DW=Object.assign({},MON,DAY);
const DATE_RE=new RegExp("^(?:(?:"+Object.keys(DW).join("|")+")\\b|[\\d:.,/–-]+|\\s+|am|pm|AM|PM)+$");
const dateTa=s=>DATE_RE.test(s)&&/[A-Za-z]/.test(s)?s.replace(new RegExp("\\b("+Object.keys(DW).join("|")+")\\b","g"),m=>DW[m]).replace(/\b(am|AM)\b/g,"காலை").replace(/\b(pm|PM)\b/g,"மாலை"):null;
const CLS=c=>c;/* class names (11-B, UKG) stay */
const EXAM=e=>{const m=String(e).match(/^Unit Test (\d+)$/);if(m)return "அலகுத் தேர்வு "+m[1];const t=DICT[e];return t||e;};
/* patterns: [regex, (match)=>Tamil]  — the parts in brackets are translated again (T) where they can be */
const PAT=[
  [/^Good (morning|afternoon|evening), (.+)$/,m=>({morning:"காலை வணக்கம்",afternoon:"மதிய வணக்கம்",evening:"மாலை வணக்கம்"}[m[1]])+", "+T(m[2])],
  [/^(Present|Absent|Late|Holiday|Leave) (\d+)$/,m=>DICT[m[1]==="Present"?"Attendance":m[1]]+" "+m[2]],
  [/^(\d+) pages? for parent$/,m=>"பெற்றோருக்கு "+m[1]+" பக்கங்கள்"],
  [/^(\d+) due$/,m=>m[1]+" நிலுவை"],
  [/^since (.+)$/,m=>T(m[1])+" முதல்"],
  [/^marked at (.+)$/,m=>m[1]+" மணிக்குப் பதிவு"],
  [/^boarded at (.+)$/,m=>m[1]+" மணிக்கு ஏறினார்"],
  [/^drop (.+)$/,m=>"இறக்குதல் "+m[1]],
  [/^✓ at (.+)$/,m=>"✓ "+m[1]+" மணிக்கு"],
  [/^Leaves school (.+)$/,m=>"பள்ளியிலிருந்து "+m[1]+" மணிக்குப் புறப்படும்"],
  [/^your stop about (.+)$/,m=>"உங்கள் நிறுத்தம் சுமார் "+m[1]],
  [/^Rank (\d+) of (\d+)$/,m=>m[2]+" பேரில் "+m[1]+"-ஆம் இடம்"],
  [/^Attendance ([\d.]+%)$/,m=>"வருகை "+m[1]],
  [/^Absent in (\w+)$/,m=>(MON[m[1]]||m[1])+" மாதம் வராத நாட்கள்"],
  [/^Late in (\w+)$/,m=>(MON[m[1]]||m[1])+" மாதம் தாமதம்"],
  [/^for (.+)$/,m=>T(m[1])+"-க்காக"],
  [/^No messages yet\. Write to (.+)\.$/,m=>"இதுவரை செய்திகள் இல்லை. "+m[1]+" அவர்களுக்கு எழுதுங்கள்."],
  [/^Child (\d+)$/,m=>"குழந்தை "+m[1]],
  [/^Class (\S+)$/,m=>"வகுப்பு "+CLS(m[1])],
  [/^roll (\d+)$/i,m=>"வரிசை எண் "+m[1]],
  [/^Admission no\. (\S+)$/,m=>"சேர்க்கை எண் "+m[1]],
  [/^Term (\d+)$/,m=>"பருவம் "+m[1]],
  [/^Unit Test (\d+)$/,m=>"அலகுத் தேர்வு "+m[1]],
  [/^(.+) results appear here once Exam work publishes them\. You will get a message\.$/,m=>"தேர்வுப் பிரிவு வெளியிட்டதும் "+EXAM(m[1])+" முடிவுகள் இங்கே தோன்றும். உங்களுக்குச் செய்தி வரும்."],
  [/^Rm (\S+)$/,m=>"அறை "+m[1]],
  [/^Bus (\S+)$/,m=>"பேருந்து "+m[1]],
  [/^bed (\S+)$/i,m=>"படுக்கை "+m[1]],
  [/^(Forenoon \(FN\)|Afternoon \(AN\)): (.+)$/,m=>DICT[m[1]]+": "+T(m[2])],
  [/^(.+) is not on a school bus route\. To add one, ask the transport in-charge\.$/,m=>m[1]+" பள்ளிப் பேருந்து வழித்தடத்தில் இல்லை. சேர்க்க, போக்குவரத்துப் பொறுப்பாளரிடம் கேளுங்கள்."],
  [/^Calling the attendant on (.+) \(demo\)$/,m=>"உதவியாளரை "+m[1]+" எண்ணில் அழைக்கிறது (மாதிரி)"],
  [/^Calling the driver on (.+) \(demo\)$/,m=>"ஓட்டுநரை "+m[1]+" எண்ணில் அழைக்கிறது (மாதிரி)"],
  [/^(\d+) (days?)$/,m=>m[1]+" நாட்கள்"],
  [/^(\d+) students?$/,m=>m[1]+" மாணவர்கள்"],
  [/^Today (\d{1,2}:\d{2}.*)$/,m=>"இன்று "+m[1]],
  [/^Yesterday (\d{1,2}:\d{2}.*)$/,m=>"நேற்று "+m[1]],
  [/^([A-Z][a-z]+) and ([A-Z][a-z]+)$/,m=>m[1]+" மற்றும் "+m[2]],
  [/^(.+) \((\d{1,2}|UKG|LKG)-([A-Z](?: CBSE| State)?)\)$/,m=>m[1]+" ("+m[2]+"-"+m[3]+")"],
  [/^(.+) · (\d+) min$/,m=>T(m[1])+" · "+m[2]+" நிமிடம்"],
];
const DYN={};/* circular text from the server */
function T(s){
  if(s==null)return s;const raw=String(s),t=raw.replace(/\s+/g," ").trim();if(!t||!/[A-Za-z]/.test(t))return raw;
  let out=DICT[t]||DYN[t];
  if(!out&&t.includes(" · ")){const parts=t.split(" · "),tp=parts.map(p=>T(p));if(tp.some((x,i)=>x!==parts[i]))out=tp.join(" · ");}
  if(!out)for(const [re,fn] of PAT){const m=t.match(re);if(m){try{out=fn(m);}catch(e){}if(out)break;}}
  if(!out)out=dateTa(t);
  if(!out)return raw;
  const lead=raw.match(/^\s*/)[0],trail=raw.match(/\s*$/)[0];return lead+out+trail;
}

/* ---------------- apply to the page ---------------- */
const SKIP="script,style,textarea,code,.notr,body [lang=ta],[contenteditable=true],.vv-lang";
const ATTR=["placeholder","aria-label","title","data-label"];
let busy=false;
/* the phone's bottom tabs have little room: shorter words there */
const SHORT={"Results":"முடிவுகள்","Teacher feedback":"கருத்து","Feedback":"கருத்து","Exam timetable":"அட்டவணை","Notices and consent":"அறிவிப்புகள்","Notices":"அறிவிப்புகள்","Chat with teacher":"உரையாடல்","School bus":"பேருந்து","Attendance":"வருகை","More":"மேலும்"};
function doText(n){const p=n.parentElement;if(!p||p.closest(SKIP))return;const v=n.nodeValue;if(!v||!/[A-Za-z]/.test(v))return;
  if(p.closest(".mtabs")){const k=v.trim();if(SHORT[k]){n.nodeValue=SHORT[k];return;}}
  const t=T(v);if(t!==v)n.nodeValue=t;}
function doEl(el){if(el.closest&&el.closest(SKIP))return;ATTR.forEach(a=>{const v=el.getAttribute&&el.getAttribute(a);if(v&&/[A-Za-z]/.test(v)){const t=T(v);if(t!==v)el.setAttribute(a,t);}});}
function walk(root){if(!root)return;
  if(root.nodeType===3){doText(root);return;}if(root.nodeType!==1)return;if(root.closest&&root.closest(SKIP))return;
  doEl(root);root.querySelectorAll&&root.querySelectorAll("[placeholder],[aria-label],[title],[data-label]").forEach(doEl);
  const w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);let n;while((n=w.nextNode()))doText(n);}
function pass(root){if(!on()||busy)return;busy=true;try{walk(root||document.body);askCirculars();}finally{busy=false;}}
const mo=new MutationObserver(list=>{if(!on()||busy)return;busy=true;try{for(const m of list){if(m.type==="characterData")doText(m.target);else if(m.type==="attributes")doEl(m.target);else m.addedNodes.forEach(walk);}}finally{busy=false;}
  askCirculars();});
function watch(){mo.disconnect();if(on()){document.documentElement.lang="ta";document.documentElement.classList.add("ta-on");
    mo.observe(document.body,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:ATTR});pass();}
  else{document.documentElement.lang="en";document.documentElement.classList.remove("ta-on");}}

/* circulars: subject and text from the server, remembered on this phone for the session */
let asking=false;const tried=new Set();
function askCirculars(){if(asking||!on()||typeof NOTICES==="undefined")return;
  const want=[];NOTICES.forEach(n=>{[n.title,n.body,...String(n.body||"").split(/\n+/)].forEach(x=>{x=String(x||"").trim();if(x&&/[A-Za-z]/.test(x)&&!DYN[x]&&!tried.has(x)&&!DICT[x])want.push(x);});});
  const batch=[...new Set(want)].slice(0,12);if(!batch.length||typeof apiCall!=="function")return;
  asking=true;batch.forEach(x=>tried.add(x));
  apiCall("POST","/api/tamil",{texts:batch}).then(r=>{const ta=(r&&r.ta)||{};let got=0;Object.entries(ta).forEach(([k,v])=>{if(v){DYN[k]=v;got++;}});
    asking=false;if(got&&on())render(true);else if(got===0)return;askCirculars();}).catch(()=>{asking=false;});}

/* ---------------- the button in the top bar ---------------- */
const BTN=()=>{const ta=lang()==="ta";return `<button type="button" class="vv-lang notr" data-act="vvLang" lang="${ta?"en":"ta"}" aria-label="${ta?"Switch to English":"தமிழில் பார்க்க"}" title="${ta?"Switch to English":"தமிழில் பார்க்க"}"><span aria-hidden="true">${ta?"A":"அ"}</span>${ta?"English":"தமிழ்"}</button>`;};
if(typeof themeBtn==="function"){const tb=themeBtn;themeBtn=function(){const h=tb.apply(this,arguments);return isPar()?BTN()+h:h;};}
ACT.vvLang=()=>{const next=lang()==="ta"?"en":"ta";try{localStorage.setItem(KEY,next);localStorage.setItem(FBKEY,next);}catch(e){}
  render(true);watch();if(typeof toast==="function")toast(next==="ta"?"தமிழ் இயக்கப்பட்டது":"English is on");};
/* the Teacher feedback page's own switch changes the whole portal too */
if(ACT.fbLang){const f=ACT.fbLang;ACT.fbLang=function(d){try{localStorage.setItem(KEY,d.l==="en"?"en":"ta");}catch(e){}const r=f.apply(this,arguments);watch();return r;};}
if(typeof READ_ACTS!=="undefined")READ_ACTS.add("vvLang");
/* keep the feedback page in step on load */
try{const l=localStorage.getItem(KEY);if(l)localStorage.setItem(FBKEY,l);}catch(e){}

/* start/stop with each render (login, logout, switching child) */
{const r0=render;render=function(){const out=r0.apply(this,arguments);if(on()){if(!document.documentElement.classList.contains("ta-on"))watch();else pass();}else if(document.documentElement.classList.contains("ta-on"))watch();return out;};}
if(typeof window!=="undefined")window.vvTa=T;
})();
