export const CV = 'https://www.nigelmarshal.com/NigelMarshal-CV/';

// The CV comes from another repo. Here a made-up one answers at its address, so the tests need neither the network nor the real CV.
export const answerWithMadeUpCv = context =>
  context.route(CV + '*', route => {
    const name = new URL(route.request().url()).pathname.split('/').pop();
    if (name === 'cv.pdf') return route.fulfill({ contentType: 'text/html', body: 'the PDF' }); // a page: not every browser of the tests shows a PDF
    return route.fulfill({ path: 'tests/made-up-cv/' + name });
  });
