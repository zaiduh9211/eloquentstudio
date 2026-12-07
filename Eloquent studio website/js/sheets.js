const SHEETS_ENDPOINT = 'https://script.google.com/macros/s/AKfycbxTHZieyCwi7xwdC4kdKIbEPxg0LSsAOgUP_77200ntRWFlEL6UPb8xv0HgTnavEXd_/exec';
const EMAILJS_SERVICE_ID = 'eloquent_studio';
const EMAILJS_TEMPLATE_ID = 'eloquent_studio_course';
const EMAILJS_PUBLIC_KEY = 'CfDB5mCnemXZPoml_';

const courseForm = document.querySelector('#join form[data-backend="sheets"]');
const contactForm = document.querySelector('#contact form[data-backend="sheets"]');

function postSheetRequest(body) {
  return new Promise((resolve, reject) => {
    const token = Array.from(window.crypto.getRandomValues(new Uint32Array(4)), (value) => value.toString(16)).join('');
    const requestId = `${Date.now()}-${token}`;
    const callbackPrefix = `applicationCallback_${requestId.replace(/-/g, '_')}`;
    const iframe = document.createElement('iframe');
    const requestForm = document.createElement('form');
    const scripts = new Set();
    const callbackNames = new Set();
    const deadline = Date.now() + 45000;
    let callbackNumber = 0;
    let pollTimer;

    function cleanup() {
      window.clearTimeout(pollTimer);
      callbackNames.forEach((name) => delete window[name]);
      scripts.forEach((script) => script.remove());
      iframe.remove();
      requestForm.remove();
    }

    function poll() {
      if (Date.now() >= deadline) {
        cleanup();
        reject(new Error('The server did not respond. Please try again.'));
        return;
      }

      pollTimer = window.setTimeout(() => {
        const script = document.createElement('script');
        const callbackName = `${callbackPrefix}_${callbackNumber++}`;
        let callbackReceived = false;
        scripts.add(script);
        callbackNames.add(callbackName);

        window[callbackName] = (payload) => {
          callbackReceived = true;
          delete window[callbackName];
          callbackNames.delete(callbackName);
          scripts.delete(script);
          script.remove();

          if (payload && payload.ready && payload.result) {
            cleanup();
            resolve(payload.result);
          } else {
            poll();
          }
        };

        script.src = `${SHEETS_ENDPOINT}?action=poll&requestId=${encodeURIComponent(requestId)}&callback=${callbackName}&_=${Date.now()}`;
        script.onload = () => {
          if (!callbackReceived) {
            delete window[callbackName];
            callbackNames.delete(callbackName);
            poll();
          }
          scripts.delete(script);
          script.remove();
        };
        script.onerror = () => {
          delete window[callbackName];
          callbackNames.delete(callbackName);
          scripts.delete(script);
          script.remove();
          poll();
        };
        document.head.appendChild(script);
      }, 500);
    }

    iframe.name = `application-request-${requestId}`;
    iframe.title = 'Application submission';
    iframe.hidden = true;
    requestForm.method = 'POST';
    requestForm.action = SHEETS_ENDPOINT;
    requestForm.target = iframe.name;
    requestForm.hidden = true;

    body.forEach((value, name) => {
      const input = document.createElement('input');
      input.type = 'hidden';
      input.name = name;
      input.value = value;
      requestForm.appendChild(input);
    });
    const requestIdInput = document.createElement('input');
    requestIdInput.type = 'hidden';
    requestIdInput.name = 'requestId';
    requestIdInput.value = requestId;
    requestForm.appendChild(requestIdInput);

    document.body.append(iframe, requestForm);
    requestForm.submit();
    poll();
  });
}

async function sendContactMessage(event) {
  event.preventDefault();

  if (!contactForm.checkValidity()) {
    contactForm.reportValidity();
    return;
  }

  const submitButton = contactForm.querySelector('button[type="submit"]');
  const successMessage = document.getElementById(contactForm.dataset.ok);
  const errorMessage = document.getElementById('errc');
  const formData = new FormData(contactForm);
  const body = new URLSearchParams({
    action: 'contact',
    name: formData.get('n'),
    email: formData.get('e'),
    message: formData.get('m'),
    date: new Date().toISOString(),
  });

  submitButton.disabled = true;
  errorMessage.style.display = 'none';
  errorMessage.textContent = '';

  try {
    const result = await postSheetRequest(body);
    if (!result.ok) {
      errorMessage.textContent = result.message || 'Could not send your message.';
      errorMessage.style.display = 'block';
      submitButton.disabled = false;
      return;
    }

    contactForm.style.display = 'none';
    successMessage.style.display = 'block';
  } catch (error) {
    errorMessage.textContent = 'Could not send your message. Please check your connection and try again.';
    errorMessage.style.display = 'block';
    submitButton.disabled = false;
    console.error('Contact message submission failed:', error);
  }
}

contactForm.addEventListener('submit', sendContactMessage);

courseForm.addEventListener('submit', async (event) => {
  event.preventDefault();

  if (!courseForm.checkValidity()) {
    courseForm.reportValidity();
    return;
  }

  const submitButton = courseForm.querySelector('button[type="submit"]');
  const successMessage = document.getElementById(courseForm.dataset.ok);
  const errorMessage = document.getElementById('errj');
  const formData = new FormData(courseForm);
  const body = new URLSearchParams({
    name: formData.get('n'),
    email: formData.get('e'),
    phone: formData.get('p'),
    systemspecs: formData.get('s'),
    qualification: formData.get('q'),
    track: formData.get('t'),
    experience: formData.get('x'),
    computerbackground: formData.get('m'),
    date: new Date().toISOString(),
  });
  const emailTemplateParams = {
    name: formData.get('n'),
    email: formData.get('e'),
    to_email: formData.get('e'),
    phone: formData.get('p'),
    system_specs: formData.get('s'),
    qualification: formData.get('q'),
    track: formData.get('t'),
    experience: formData.get('x'),
    computer_background: formData.get('m'),
  };

  submitButton.disabled = true;
  errorMessage.style.display = 'none';
  errorMessage.textContent = '';

  try {
    const result = await postSheetRequest(body);
    if (!result.ok) {
      errorMessage.textContent = result.message || 'Could not submit your application.';
      errorMessage.style.display = 'block';
      submitButton.disabled = false;
      return;
    }

    try {
      await emailjs.send(EMAILJS_SERVICE_ID, EMAILJS_TEMPLATE_ID, emailTemplateParams, {
        publicKey: EMAILJS_PUBLIC_KEY,
      });
      successMessage.textContent = 'Application submitted. We’ll contact you with the next steps.';
    } catch (emailError) {
      successMessage.textContent = 'Application submitted, but we could not send the confirmation email.';
      console.error('Application was saved, but the confirmation email failed:', emailError);
    }

    courseForm.style.display = 'none';
    successMessage.style.display = 'block';
  } catch (error) {
    errorMessage.textContent = 'Could not send your application. Please check your connection and try again.';
    errorMessage.style.display = 'block';
    submitButton.disabled = false;
    console.error('Course application submission failed:', error);
  }
});
