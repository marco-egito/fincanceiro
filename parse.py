import PyPDF2
with open('inter.pdf', 'rb') as file:
    reader = PyPDF2.PdfReader(file)
    text = ''
    for page in reader.pages:
        text += page.extract_text()
    print('--- OUTPUT ---')
    print(text)
