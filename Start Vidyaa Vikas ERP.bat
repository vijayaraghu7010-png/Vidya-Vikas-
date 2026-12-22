@echo off
cd /d "%~dp0"
if not exist backend\target\vidyaa-vikas-erp.jar (
  echo Building the server for the first time. This takes a few minutes...
  pushd backend
  call mvnw.cmd -q package -DskipTests
  popd
)
start "" http://localhost:8090
java -jar backend\target\vidyaa-vikas-erp.jar
pause
