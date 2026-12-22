@echo off
rem Vidyaa Vikas ERP on this computer (Node.js 22.5 or newer). The data is kept in data\kv.db.
cd /d "%~dp0"
if not exist node_modules (
  echo Getting the server ready for the first time...
  call npm install --omit=dev
)
rem the first time after the move from the Java server, copy data\erp.db into data\kv.db (erp.db is only read, never changed)
if not exist data\kv.db if exist data\erp.db (
  node server\import-db.js data\erp.db --data=data
)
start "" http://localhost:8090
node server\server.js --port=8090
pause
