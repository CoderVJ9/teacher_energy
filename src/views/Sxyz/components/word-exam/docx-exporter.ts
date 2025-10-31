import {
  Document,
  Packer,
  Paragraph,
  TextRun,
  ImageRun,
  HeadingLevel,
  AlignmentType,
  Media,
} from 'docx'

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

export class DocxExporter {
  /**
   * 导出题目为 DOCX 文档
   */
  static async exportQuestions(questions: Question[], title: string = '试卷'): Promise<Blob> {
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
   * 创建单个题目的段落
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

    // 题目图片
    if (question.images.length > 0) {
      console.log(`处理题目 ${question.questionNumber} 的 ${question.images.length} 张图片`)

      for (const imageData of question.images) {
        try {
          // 检查是否是 base64 格式
          if (imageData.startsWith('data:image/')) {
            const base64Data = imageData.split(',')[1]
            if (base64Data) {
              const buffer = Buffer.from(base64Data, 'base64')
              console.log(`图片 buffer 大小: ${buffer.length} bytes`)

              try {
                // 尝试使用更简单的 ImageRun 创建方式
                const imageRun = new ImageRun({
                  data: buffer,
                  transformation: {
                    width: 400,
                    height: 300,
                  },
                } as any) // 临时使用 any 类型绕过类型检查

                paragraphs.push(
                  new Paragraph({
                    children: [imageRun],
                    spacing: {
                      after: 100,
                    },
                  }),
                )
                console.log('题目图片添加成功')
              } catch (imgError) {
                console.warn('ImageRun 创建失败:', imgError)
                // 添加文本占位符
                paragraphs.push(
                  new Paragraph({
                    children: [
                      new TextRun({
                        text: '[题目图片]',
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
              console.log('题目图片添加成功')
            }
          } else {
            console.warn('图片格式不正确:', imageData.substring(0, 50))
          }
        } catch (error) {
          console.warn('题目图片处理失败:', error)
          // 如果图片处理失败，添加占位文本
          paragraphs.push(
            new Paragraph({
              children: [
                new TextRun({
                  text: '[图片加载失败]',
                  italics: true,
                  color: '999999',
                }),
              ],
              spacing: {
                after: 100,
              },
            }),
          )
        }
      }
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
        } else if (option.type === 'image' && option.imageData) {
          // 选项标签
          paragraphs.push(
            new Paragraph({
              children: [
                new TextRun({
                  text: `${optionLabel}. `,
                  size: 20,
                  bold: true,
                }),
              ],
            }),
          )

          // 选项图片
          try {
            if (option.imageData.startsWith('data:image/')) {
              const base64Data = option.imageData.split(',')[1]
              if (base64Data) {
                const buffer = Buffer.from(base64Data, 'base64')

                try {
                  // 尝试使用更简单的 ImageRun 创建方式
                  const imageRun = new ImageRun({
                    data: buffer,
                    transformation: {
                      width: 250,
                      height: 200,
                    },
                  } as unknown) // 临时使用 any 类型绕过类型检查

                  paragraphs.push(
                    new Paragraph({
                      children: [imageRun],
                      spacing: {
                        after: 50,
                      },
                    }),
                  )
                  console.log('选项图片添加成功')
                } catch (imgError) {
                  console.warn('选项 ImageRun 创建失败:', imgError)
                  // 添加文本占位符
                  paragraphs.push(
                    new Paragraph({
                      children: [
                        new TextRun({
                          text: '[选项图片]',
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
              }
            }
          } catch (error) {
            console.warn('选项图片处理失败:', error)
            // 如果图片处理失败，显示文本
            paragraphs.push(
              new Paragraph({
                children: [
                  new TextRun({
                    text: `${optionLabel}. [图片加载失败]`,
                    size: 20,
                    italics: true,
                    color: '999999',
                  }),
                ],
                spacing: {
                  after: 50,
                },
              }),
            )
          }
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
   * 导出并下载题目
   */
  static async exportAndDownload(
    questions: Question[],
    title: string = '试卷',
    filename?: string,
  ): Promise<void> {
    try {
      const blob = await this.exportQuestions(questions, title)
      const downloadFilename = filename || `${title}_${new Date().getTime()}.docx`
      this.downloadDocx(blob, downloadFilename)
    } catch (error) {
      console.error('导出失败:', error)
      throw new Error('导出 DOCX 文件失败')
    }
  }
}
