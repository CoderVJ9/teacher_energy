import { Document, Packer, Paragraph, TextRun, HeadingLevel, AlignmentType } from 'docx'

interface QuestionOption {
  type: 'text' | 'image'
  content: string
  imageData?: string
}

interface Question {
  questionNumber: string
  title: string
  content: string
  options: QuestionOption[]
  images: string[]
}

export class SimpleExporter {
  /**
   * 导出题目为 DOCX 文档（仅文本，不包含图片）
   */
  static async exportQuestionsTextOnly(
    questions: Question[],
    title: string = '试卷',
  ): Promise<Blob> {
    const doc = new Document({
      sections: [
        {
          properties: {},
          children: [
            // 标题
            new Paragraph({
              children: [
                new TextRun({
                  text: title,
                  bold: true,
                  size: 32,
                }),
              ],
              heading: HeadingLevel.TITLE,
              alignment: AlignmentType.CENTER,
              spacing: {
                after: 400,
              },
            }),

            // 题目
            ...questions.flatMap((question) => this.createQuestionParagraphs(question)),
          ],
        },
      ],
    })

    return await Packer.toBlob(doc)
  }

  /**
   * 创建单个题目的段落（仅文本）
   */
  private static createQuestionParagraphs(question: Question): Paragraph[] {
    const paragraphs: Paragraph[] = []

    // 题目标题
    const questionTitle = `${question.questionNumber}. ${question.title || question.content}`
    paragraphs.push(
      new Paragraph({
        children: [
          new TextRun({
            text: questionTitle,
            bold: true,
            size: 24,
          }),
        ],
        spacing: {
          before: 200,
          after: 100,
        },
      }),
    )

    // 题目内容（如果标题和内容不同）
    if (question.title && question.content && question.title !== question.content) {
      paragraphs.push(
        new Paragraph({
          children: [
            new TextRun({
              text: question.content,
              size: 22,
            }),
          ],
          spacing: {
            after: 100,
          },
        }),
      )
    }

    // 题目图片占位符
    if (question.images.length > 0) {
      paragraphs.push(
        new Paragraph({
          children: [
            new TextRun({
              text: `[包含 ${question.images.length} 张图片]`,
              italics: true,
              color: '666666',
            }),
          ],
          spacing: {
            after: 100,
          },
        }),
      )
    }

    // 选项
    if (question.options.length > 0) {
      question.options.forEach((option, index) => {
        const optionLabel = String.fromCharCode(65 + index) // A, B, C, D...

        if (option.type === 'text') {
          paragraphs.push(
            new Paragraph({
              children: [
                new TextRun({
                  text: `${optionLabel}. ${option.content}`,
                  size: 20,
                }),
              ],
              spacing: {
                after: 50,
              },
            }),
          )
        } else if (option.type === 'image') {
          paragraphs.push(
            new Paragraph({
              children: [
                new TextRun({
                  text: `${optionLabel}. [图片选项]`,
                  size: 20,
                  italics: true,
                  color: '666666',
                }),
              ],
              spacing: {
                after: 50,
              },
            }),
          )
        }
      })
    }

    // 题目间距
    paragraphs.push(
      new Paragraph({
        text: '',
        spacing: {
          after: 200,
        },
      }),
    )

    return paragraphs
  }

  /**
   * 下载 DOCX 文件
   */
  static downloadDocx(blob: Blob, filename: string = '试卷.docx'): void {
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = filename
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
  }

  /**
   * 导出并下载题目（仅文本）
   */
  static async exportAndDownloadTextOnly(
    questions: Question[],
    title: string = '试卷',
    filename?: string,
  ): Promise<void> {
    try {
      const blob = await this.exportQuestionsTextOnly(questions, title)
      const downloadFilename = filename || `${title}_文本版_${new Date().getTime()}.docx`
      this.downloadDocx(blob, downloadFilename)
    } catch (error) {
      console.error('导出失败:', error)
      throw new Error('导出 DOCX 文件失败')
    }
  }
}
