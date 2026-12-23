
(function(){
  var profileModal=document.getElementById('profileModal');
  var profileBtn=document.getElementById('profileBtn');
  var closeBtn=document.getElementById('closeProfileBtn');
  var saveBtn=document.getElementById('saveProfileBtn');
  var resetBtn=document.getElementById('resetProfileBtn');
  var exportBtn=document.getElementById('exportProfileBtn');
  var picWrap=document.getElementById('profilePicWrap');
  var picInput=document.getElementById('profilePicInput');
  var picImg=document.getElementById('profilePicImg');
  var picPlaceholder=document.getElementById('profilePicPlaceholder');
  if(!profileModal)return;

  var fields=['pName','pFather','pPhone','pCNIC','pEmail','pDOB','pAddress','pProvince','pDistrict','pTehsil','pMandi','pAcres','pIrrigation','pCrops','pLivestock','pBank','pAccount','pKCC','pInsurance','pExperience','pEducation','pLang','pEmergency','pAbout'];

  profileBtn.addEventListener('click',function(){profileModal.style.display='flex';loadProfile()});
  closeBtn.addEventListener('click',function(){profileModal.style.display='none'});
  profileModal.addEventListener('click',function(e){if(e.target===profileModal)profileModal.style.display='none'});
  document.addEventListener('keydown',function(e){if(e.key==='Escape'&&profileModal.style.display==='flex')profileModal.style.display='none'});

  picWrap.addEventListener('click',function(){picInput.click()});
  picInput.addEventListener('change',function(){
    var f=picInput.files[0];if(!f)return;
    if(f.size>2*1024*1024){showToast('Photo too large. Max 2MB.','error');return}
    var reader=new FileReader();
    reader.onload=function(e){
      picImg.src=e.target.result;picImg.style.display='block';picPlaceholder.style.display='none';
      var profile=loadFromStorage();
      profile.picture=e.target.result;
      saveToStorage(profile);
    };
    reader.readAsDataURL(f);
  });

  function loadFromStorage(){
    return AgriStore.read('agri_user_profile',{})
  }
  function saveToStorage(p){try{AgriStore.write('agri_user_profile',p)}catch(e){showToast('Storage full. Cannot save.','error')}}

  function loadProfile(){
    var p=loadFromStorage();
    fields.forEach(function(id){
      var el=document.getElementById(id);
      if(el)el.value=p[id]||'';
    });
    if(p.picture){
      picImg.src=p.picture;picImg.style.display='block';picPlaceholder.style.display='none';
    }else{
      picImg.style.display='none';picPlaceholder.style.display='block';
    }
  }

  function saveProfile(){
    var p={};
    var name=document.getElementById('pName').value.trim();
    if(!name){showToast('Name is required!','error');document.getElementById('pName').focus();return}
    fields.forEach(function(id){
      var el=document.getElementById(id);
      if(el)p[id]=el.value.trim();
    });
    var existing=loadFromStorage();
    if(existing.picture)p.picture=existing.picture;

    saveToStorage(p);
    updateTopbar(p);
    profileModal.style.display='none';
    showToast('Profile saved! Shukriya','success');
  }

  function updateTopbar(p){
    var nameEl=document.getElementById('userNameDisplay');
    var avatarEl=document.getElementById('tbAvatar');
    if(nameEl&&p.pName)nameEl.textContent=p.pName.split(' ')[0];
    if(p.picture&&avatarEl){
      avatarEl.innerHTML='<img src="'+p.picture+'" alt="Profile" style="width:100%;height:100%;border-radius:50%;object-fit:cover"/>';
    }else if(p.pName&&avatarEl){
      var initial=p.pName.charAt(0).toUpperCase();
      avatarEl.textContent=initial;
    }
    var heroGreeting=document.getElementById('heroGreeting');
    if(heroGreeting&&p.pName){
      var h=new Date().getHours();
      var gr=h<12?'Good Morning':h<17?'Good Afternoon':'Good Evening';
      heroGreeting.textContent=gr+', '+p.pName.split(' ')[0];
    }
  }

  saveBtn.addEventListener('click',saveProfile);

  resetBtn.addEventListener('click',function(){
    if(!confirm('Reset all profile data? This cannot be undone.'))return;
    AgriStore.remove('agri_user_profile');
    fields.forEach(function(id){var el=document.getElementById(id);if(el)el.value=''});
    picImg.style.display='none';picPlaceholder.style.display='block';
    showToast('Profile reset.','info');
  });

  exportBtn.addEventListener('click',function(){
    var p=loadFromStorage();
    var txt='=== AgriPortal Pakistan - My Profile ===\n\n';
    txt+='Name: '+(p.pName||'N/A')+'\n';
    txt+="Father's Name: "+(p.pFather||'N/A')+'\n';
    txt+='Phone: '+(p.pPhone||'N/A')+'\n';
    txt+='CNIC: '+(p.pCNIC||'N/A')+'\n';
    txt+='Email: '+(p.pEmail||'N/A')+'\n';
    txt+='DOB: '+(p.pDOB||'N/A')+'\n';
    txt+='Address: '+(p.pAddress||'N/A')+'\n\n';
    txt+='Province: '+(p.pProvince||'N/A')+'\n';
    txt+='District: '+(p.pDistrict||'N/A')+'\n';
    txt+='Tehsil: '+(p.pTehsil||'N/A')+'\n';
    txt+='Nearest Mandi: '+(p.pMandi||'N/A')+'\n\n';
    txt+='Farm Size: '+(p.pAcres||'N/A')+' acres\n';
    txt+='Irrigation: '+(p.pIrrigation||'N/A')+'\n';
    txt+='Primary Crops: '+(p.pCrops||'N/A')+'\n';
    txt+='Livestock: '+(p.pLivestock||'N/A')+'\n\n';
    txt+='Bank: '+(p.pBank||'N/A')+'\n';
    txt+='Account: '+(p.pAccount||'N/A')+'\n';
    txt+='KCC: '+(p.pKCC||'N/A')+'\n';
    txt+='Insurance: '+(p.pInsurance||'N/A')+'\n\n';
    txt+='Experience: '+(p.pExperience||'N/A')+' years\n';
    txt+='Education: '+(p.pEducation||'N/A')+'\n';
    txt+='Language: '+(p.pLang||'N/A')+'\n';
    txt+='Emergency: '+(p.pEmergency||'N/A')+'\n';
    txt+='About: '+(p.pAbout||'N/A')+'\n';
    txt+='\nGenerated: '+new Date().toLocaleString('en-PK')+'\n';
    var blob=new Blob([txt],{type:'text/plain'});
    var url=URL.createObjectURL(blob);
    var a=document.createElement('a');a.href=url;a.download='AgriPortal_Profile.txt';a.click();
    URL.revokeObjectURL(url);
    showToast('Profile exported!','success');
  });

  var p=loadFromStorage();
  if(p.pName||p.picture)updateTopbar(p);
})();
