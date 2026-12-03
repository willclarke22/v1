"""Explicit private-runtime preparation; never run from an export request."""
import importlib.util, os, pathlib, subprocess, sys
sys.dont_write_bytecode=True
HERE=pathlib.Path(__file__).resolve().parent
spec=importlib.util.spec_from_file_location('myway_managed_lab',HERE.parent/'r62b4'/'managed-lab.py')
lab=importlib.util.module_from_spec(spec);spec.loader.exec_module(lab)
lab.check_root()
py=lab.ensure_python()
env={k:v for k,v in lab.setup_env().items() if not any(x in k.upper() for x in ('API_KEY','TOKEN','SECRET','PASSWORD'))}
check='import imageio_ffmpeg,subprocess; subprocess.run([imageio_ffmpeg.get_ffmpeg_exe(),"-version"],check=True,stdout=subprocess.DEVNULL)'
if subprocess.run([str(py),'-I','-c',check],env=env).returncode:
    print('Preparing pinned FFmpeg package in private browser environment...',flush=True)
    subprocess.check_call([str(py),'-I','-m','pip','--disable-pip-version-check','install','imageio-ffmpeg==0.6.0'],env=env)
subprocess.check_call([str(py),'-I','-c',check],env=env)
# Validate the actual browser, not just the executable path.
subprocess.check_call([str(py),'-I','-c','from playwright.sync_api import sync_playwright; p=sync_playwright().start(); b=p.chromium.launch(headless=True); page=b.new_page(offline=True); page.set_content("<p>MyWay replay check</p>"); assert page.screenshot()[:8]==bytes.fromhex("89504e470d0a1a0a"); b.close(); p.stop()'],env=env)
print('Private replay browser and FFmpeg verified. No learning calls made.',flush=True)
