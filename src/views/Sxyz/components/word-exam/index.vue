<template>
  <div>
    <el-upload
      class="upload-demo"
      ref="wordUpload"
      v-model:file-list="wordFileList"
      @exceed="handleWordExceed"
      :auto-upload="false"
      :limit="1"
      @change="handleChange"
    >
      <template #trigger>
        <el-button type="primary">点击上传Word试卷</el-button>
      </template>
      <template #tip>
        <div class="el-upload__tip">支持DOCX格式</div>
      </template>
    </el-upload>

    <div v-html="htmlContent" class="result"></div>
    <div class="error" v-if="errorMsg">{{ errorMsg }}</div>

    <!-- 解析结果操作区 -->
    <div v-if="examData.questions.length > 0" class="actions" style="margin-top: 20px">
      <el-button @click="exportSelectedQuestions" type="success"> 导出选中题目 </el-button>
      <el-button @click="showQuestionSelector = true" type="info"> 选择题目 </el-button>
      <el-button @click="debugImages" type="warning"> 调试图片信息 </el-button>
      <el-button @click="exportTextOnly" type="primary"> 导出文本版 </el-button>
      <el-button @click="showRawHtml" type="info"> 显示原始HTML </el-button>
      <el-button @click="testImageDisplay" type="danger"> 测试图片显示 </el-button>
    </div>

    <!-- 题目选择对话框 -->
    <el-dialog v-model="showQuestionSelector" title="选择要导出的题目" width="60%">
      <div class="question-selector">
        <el-checkbox-group v-model="selectedQuestions">
          <div
            v-for="question in examData.questions"
            :key="question.questionNumber"
            class="question-checkbox"
            style="margin: 10px 0; padding: 10px; border: 1px solid #eee"
          >
            <el-checkbox :value="question.questionNumber">
              第 {{ question.questionNumber }} 题:
              {{ question.title || question.content.substring(0, 50) }}...
            </el-checkbox>
          </div>
        </el-checkbox-group>
      </div>
      <template #footer>
        <el-button @click="showQuestionSelector = false">取消</el-button>
        <el-button type="primary" @click="confirmSelection">确定</el-button>
      </template>
    </el-dialog>
  </div>
</template>
<script setup lang="ts">
import {
  genFileId,
  type UploadInstance,
  type UploadProps,
  type UploadRawFile,
  type UploadUserFile,
  ElMessage,
} from 'element-plus'
import mammoth from 'mammoth'
import JSZip from 'jszip'
import { DocxExporter } from './docx-exporter'
import { SimpleExporter } from './simple-exporter'

defineOptions({ name: 'word-exam' })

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

interface ExamData {
  title: string
  questions: Question[]
}

const wordUpload = useTemplateRef<UploadInstance>('wordUpload')
const wordFileList = ref<UploadUserFile[]>([])

const htmlContent = ref('')
const errorMsg = ref('')
const examData = ref<ExamData>({ title: '', questions: [] })
const showQuestionSelector = ref(false)
const selectedQuestions = ref<string[]>([])
const rawHtmlContent = ref('')

const handleWordExceed: UploadProps['onExceed'] = (files) => {
  wordUpload.value!.clearFiles()
  const file = files[0] as UploadRawFile
  file.uid = genFileId()
  wordUpload.value!.handleStart(file)
}

const handleChange = (file: UploadUserFile) => {
  parseWordWithImages(file.raw!)
}

const parseWordWithImages = async (file: File) => {
  try {
    errorMsg.value = ''
    htmlContent.value = '正在解析文档...'

    // 读取文件为 ArrayBuffer
    const arrayBuffer = await file.arrayBuffer()

    // 使用 JSZip 解析 DOCX 文件
    const zip = new JSZip()
    const docxZip = await zip.loadAsync(arrayBuffer)

    // 提取图片 - 改进版本
    const extractedImages: { [key: string]: string } = {}
    const mediaFolder = docxZip.folder('word/media')

    console.log('检查 DOCX 结构:', Object.keys(docxZip.files))

    if (mediaFolder) {
      console.log('找到 media 文件夹，包含文件:', Object.keys(mediaFolder.files))

      for (const [filename, file] of Object.entries(mediaFolder.files)) {
        if (!file.dir && /\.(png|jpg|jpeg|gif|bmp|wmf|emf)$/i.test(filename)) {
          try {
            const imageData = await file.async('base64')
            const mimeType = getMimeType(filename)
            const imageUrl = `data:${mimeType};base64,${imageData}`
            extractedImages[filename] = imageUrl
            console.log(`提取图片: ${filename}, 大小: ${imageData.length} bytes, 类型: ${mimeType}`)
          } catch (error) {
            console.error(`提取图片 ${filename} 失败:`, error)
          }
        }
      }
    } else {
      console.log('未找到 word/media 文件夹')
    }

    console.log('总共提取图片数量:', Object.keys(extractedImages).length)

    // 使用 mammoth 转换为 HTML，改进图片处理
    const result = await mammoth.convertToHtml(
      { arrayBuffer },
      {
        convertImage: mammoth.images.imgElement((image) => {
          console.log('处理图片:', {
            contentType: image.contentType,
          })

          return image
            .read('base64')
            .then((imageBuffer) => {
              const base64 = imageBuffer.toString()
              // 确保 contentType 正确
              let contentType = image.contentType || 'image/png'

              // 处理特殊的图片格式
              if (contentType === 'image/x-wmf' || contentType === 'image/wmf') {
                contentType = 'image/png'
              }
              if (contentType === 'image/x-emf' || contentType === 'image/emf') {
                contentType = 'image/png'
              }
              if (!contentType.startsWith('image/')) {
                contentType = 'image/png'
              }

              const imageUrl = `data:${contentType};base64,${base64}`
              console.log('Mammoth 转换图片成功:', {
                contentType,
                size: base64.length,
                preview: imageUrl.substring(0, 100) + '...',
              })

              return {
                src: imageUrl,
                alt: '题目图片',
                style: 'max-width: 100%; height: auto; display: block; margin: 10px 0;',
              }
            })
            .catch((error) => {
              console.error('图片转换失败:', error)
              return {
                src: 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjAwIiBoZWlnaHQ9IjEwMCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48cmVjdCB3aWR0aD0iMjAwIiBoZWlnaHQ9IjEwMCIgZmlsbD0iI2Y1ZjVmNSIgc3Ryb2tlPSIjY2NjIi8+PHRleHQgeD0iMTAwIiB5PSI1MCIgZm9udC1mYW1pbHk9IkFyaWFsIiBmb250LXNpemU9IjEyIiBmaWxsPSIjNjY2IiB0ZXh0LWFuY2hvcj0ibWlkZGxlIiBkeT0iLjNlbSI+5Zu+54mH5Yqg6L295aSx6LSlPC90ZXh0Pjwvc3ZnPg==',
                alt: '图片加载失败',
                style: 'max-width: 200px; height: 100px; display: block; margin: 10px 0;',
              }
            })
        }),
        // 添加样式映射以保持格式
        styleMap: [
          "p[style-name='Heading 1'] => h1:fresh",
          "p[style-name='Heading 2'] => h2:fresh",
          "p[style-name='Title'] => h1.title:fresh",
        ],
      },
    )

    // 保存原始 HTML 用于调试
    rawHtmlContent.value = result.value
    console.log('Mammoth HTML 结果:', result.value.substring(0, 500) + '...')

    // 检查转换后的HTML中是否有图片
    const tempDiv = document.createElement('div')
    tempDiv.innerHTML = result.value
    const convertedImages = tempDiv.querySelectorAll('img')
    console.log(`转换后的HTML包含 ${convertedImages.length} 张图片`)
    convertedImages.forEach((img, idx) => {
      console.log(`转换图片 ${idx + 1}:`, {
        src: img.src?.substring(0, 50) + '...',
        alt: img.alt,
        style: img.style.cssText,
      })
    })

    // 解析 HTML 内容，传入提取的图片作为备用
    const parsedData = parseExamContent(result.value, extractedImages)
    examData.value = parsedData

    // 显示解析结果
    htmlContent.value = generatePreviewHtml(parsedData)

    console.log('解析结果:', parsedData)
  } catch (error) {
    console.error('解析文档失败:', error)
    errorMsg.value = `解析文档失败: ${error instanceof Error ? error.message : '未知错误'}`
    htmlContent.value = ''
  }
}

const getMimeType = (filename: string): string => {
  const ext = filename.toLowerCase().split('.').pop()
  const mimeTypes: { [key: string]: string } = {
    png: 'image/png',
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    gif: 'image/gif',
    bmp: 'image/bmp',
  }
  return mimeTypes[ext || ''] || 'image/png'
}

const parseExamContent = (html: string, images: { [key: string]: string }): ExamData => {
  const parser = new DOMParser()
  const doc = parser.parseFromString(html, 'text/html')

  const examData: ExamData = {
    title: '',
    questions: [],
  }

  // 调试：检查HTML中的所有图片
  const allImages = doc.querySelectorAll('img')
  console.log(`HTML中发现 ${allImages.length} 张图片`)
  allImages.forEach((img, idx) => {
    const src = img.getAttribute('src')
    console.log(`图片 ${idx + 1}: ${src?.substring(0, 50)}...`)
  })

  // 提取标题（通常是第一个 h1 或 p 标签中的内容）
  const titleElement = doc.querySelector('h1, h2, h3') || doc.querySelector('p')
  if (titleElement) {
    examData.title = titleElement.textContent?.trim() || ''
  }

  // 查找所有段落和其他可能包含内容的元素
  const allElements = Array.from(doc.querySelectorAll('p, div'))
  let currentQuestion: Question | null = null

  for (const element of allElements) {
    const text = element.textContent?.trim() || ''

    // 检查是否是题号（匹配各种题号格式）
    const questionMatch =
      text.match(/^(\d+)[.、．]\s*(.*)/) ||
      text.match(/^第(\d+)题[.、．]?\s*(.*)/) ||
      text.match(/^(\d+)\s*[.、．]\s*(.*)/)

    if (questionMatch) {
      // 保存上一题
      if (currentQuestion) {
        examData.questions.push(currentQuestion)
      }

      // 开始新题
      currentQuestion = {
        questionNumber: questionMatch[1] || '',
        title: questionMatch[2] || '',
        content: '',
        options: [],
        images: [],
      }

      // 提取题目中的图片
      const imgs = element.querySelectorAll('img')
      imgs.forEach((img) => {
        const src = img.getAttribute('src')
        if (src && currentQuestion) {
          console.log('题目图片:', src.substring(0, 50) + '...')
          currentQuestion.images.push(src)
        }
      })

      continue
    }

    // 检查是否是选项（A、B、C、D等）
    const optionMatch = text.match(/^([A-Z])[.、．]\s*(.*)/)

    if (optionMatch && currentQuestion) {
      const option: QuestionOption = {
        type: 'text',
        content: optionMatch[2] || '',
      }

      // 检查选项中是否有图片
      const imgs = element.querySelectorAll('img')
      if (imgs.length > 0) {
        option.type = 'image'
        option.imageData = imgs[0]?.getAttribute('src') || ''
        console.log('选项图片:', option.imageData.substring(0, 50) + '...')
      }

      currentQuestion.options.push(option)
      continue
    }

    // 如果不是题号也不是选项，且当前有题目，则作为题目内容
    if (currentQuestion && text && !text.match(/^[A-Z][.、．]/)) {
      if (currentQuestion.content) {
        currentQuestion.content += '\n' + text
      } else {
        currentQuestion.content = text
      }

      // 提取内容中的图片
      const imgs = element.querySelectorAll('img')
      imgs.forEach((img) => {
        const src = img.getAttribute('src')
        if (src && currentQuestion) {
          console.log('内容图片:', src.substring(0, 50) + '...')
          currentQuestion.images.push(src)
        }
      })
    }

    // 如果当前元素只包含图片（没有文本），也要提取图片
    if (currentQuestion && !text && element.querySelectorAll('img').length > 0) {
      const imgs = element.querySelectorAll('img')
      imgs.forEach((img) => {
        const src = img.getAttribute('src')
        if (src && currentQu) {
          console.log('独立图片:', src.substring(0, 50) + '...')
          currentQuestion.images.push(src)
        }
      })
    }
  }

  // 保存最后一题
  if (currentQuestion) {
    examData.questions.push(currentQuestion)
  }

  return examData
}

const generatePreviewHtml = (data: ExamData): string => {
  let html = `<div class="exam-preview">
    <h2 class="exam-title">${data.title}</h2>
    <div class="questions-count">共 ${data.questions.length} 题</div>`

  data.questions.forEach((question) => {
    html += `
      <div class="question-item" style="margin: 20px 0; padding: 15px; border: 1px solid #ddd; border-radius: 8px;">
        <div class="question-header">
          <strong>第 ${question.questionNumber} 题</strong>
          ${question.title ? `<span class="question-title">: ${question.title}</span>` : ''}
        </div>

        ${question.content ? `<div class="question-content" style="margin: 10px 0;">${question.content}</div>` : ''}

        ${
          question.images.length > 0
            ? `
          <div class="question-images" style="margin: 10px 0;">
            <div style="color: #666; font-size: 12px; margin-bottom: 5px;">题目图片 (${question.images.length} 张):</div>
            ${question.images
              .map(
                (img, imgIdx) => `
              <div style="margin: 10px 0; padding: 5px; border: 1px solid #eee; border-radius: 4px;">
                <img src="${img}"
                     style="max-width: 100%; height: auto; display: block; margin: 0 auto; border-radius: 4px;"
                     onerror="console.error('图片加载失败:', this.src); this.style.display='none'; this.nextSibling.style.display='block';"
                     onload="console.log('图片加载成功:', this.src.substring(0, 50) + '...')" />
                <div style="display:none; color:red; font-size:12px; text-align:center; padding: 20px;">
                  图片加载失败<br>
                  <small>${img.substring(0, 50)}...</small>
                </div>
              </div>
            `,
              )
              .join('')}
          </div>
        `
            : ''
        }

        ${
          question.options.length > 0
            ? `
          <div class="question-options" style="margin: 10px 0;">
            ${question.options
              .map(
                (option, index) => `
              <div class="option" style="margin: 5px 0;">
                <strong>${String.fromCharCode(65 + index)}.</strong>
                ${
                  option.type === 'image'
                    ? `<div style="margin-left: 10px;">
                         <img src="${option.imageData}"
                              style="max-width: 200px; height: auto; display: block; border: 1px solid #ddd; border-radius: 4px;"
                              onerror="console.error('选项图片加载失败:', this.src); this.style.display='none'; this.nextSibling.style.display='block';"
                              onload="console.log('选项图片加载成功')" />
                         <div style="display:none; color:red; font-size:12px;">选项图片加载失败</div>
                       </div>`
                    : `<span style="margin-left: 10px;">${option.content}</span>`
                }
              </div>
            `,
              )
              .join('')}
          </div>
        `
            : ''
        }
      </div>
    `
  })

  html += '</div>'
  return html
}

const confirmSelection = () => {
  showQuestionSelector.value = false
  console.log('选中的题目:', selectedQuestions.value)
}

const debugImages = () => {
  console.log('=== 图片调试信息 ===')
  examData.value.questions.forEach((q) => {
    console.log(`题目 ${q.questionNumber}:`)
    console.log(`  - 标题: ${q.title}`)
    console.log(`  - 内容: ${q.content.substring(0, 100)}...`)
    console.log(`  - 图片数量: ${q.images.length}`)
    q.images.forEach((img, idx) => {
      console.log(`  - 图片 ${idx + 1}: ${img.substring(0, 50)}...`)
    })
    console.log(`  - 选项数量: ${q.options.length}`)
    q.options.forEach((opt, idx) => {
      console.log(
        `  - 选项 ${String.fromCharCode(65 + idx)}: ${opt.type} - ${opt.content || '[图片]'}`,
      )
      if (opt.type === 'image' && opt.imageData) {
        console.log(`    图片数据: ${opt.imageData.substring(0, 50)}...`)
      }
    })
    console.log('---')
  })

  ElMessage.info('图片调试信息已输出到控制台')
}

const exportTextOnly = async () => {
  if (examData.value.questions.length === 0) {
    ElMessage.warning('没有题目可导出')
    return
  }

  try {
    ElMessage.info('正在生成文本版 DOCX 文件...')

    const title = examData.value.title || '试卷'
    const filename = `${title}_文本版_${examData.value.questions.length}题.docx`

    await SimpleExporter.exportAndDownloadTextOnly(examData.value.questions, title, filename)

    ElMessage.success(`成功导出文本版，共 ${examData.value.questions.length} 道题目`)
  } catch (error) {
    console.error('文本版导出失败:', error)
    ElMessage.error('文本版导出失败，请重试')
  }
}

const showRawHtml = () => {
  if (!rawHtmlContent.value) {
    ElMessage.warning('没有原始HTML内容')
    return
  }

  // 在新窗口中显示原始 HTML
  const newWindow = window.open('', '_blank')
  if (newWindow) {
    newWindow.document.write(`
      <html>
        <head>
          <title>原始 HTML 内容</title>
          <style>
            body { font-family: Arial, sans-serif; margin: 20px; }
            img { max-width: 300px; border: 1px solid #ddd; margin: 5px; }
            pre { background: #f5f5f5; padding: 10px; overflow: auto; }
          </style>
        </head>
        <body>
          <h2>Mammoth 转换的原始 HTML</h2>
          <div style="border: 1px solid #ccc; padding: 10px; margin: 10px 0;">
            ${rawHtmlContent.value}
          </div>
          <h3>HTML 源码</h3>
          <pre>${rawHtmlContent.value.replace(/</g, '&lt;').replace(/>/g, '&gt;')}</pre>
        </body>
      </html>
    `)
    newWindow.document.close()
  }

  ElMessage.info('原始HTML已在新窗口中打开')
}

const testImageDisplay = () => {
  if (!rawHtmlContent.value) {
    ElMessage.warning('请先上传并解析文档')
    return
  }

  // 直接显示mammoth转换的原始HTML，这样可以看到图片是否正确转换
  const testHtml = `
    <div style="padding: 20px;">
      <h3>原始HTML图片测试</h3>
      <p style="color: #666; margin-bottom: 20px;">直接显示mammoth转换的HTML内容，检查图片是否正确转换</p>
      <div style="border: 2px solid #409eff; padding: 15px; border-radius: 8px; background: #f9f9f9;">
        ${rawHtmlContent.value}
      </div>
    </div>
  `

  // 临时替换显示内容
  htmlContent.value = testHtml

  ElMessage.info('已切换到原始HTML测试模式，可以看到mammoth直接转换的结果')
}

const exportSelectedQuestions = async () => {
  if (selectedQuestions.value.length === 0) {
    ElMessage.warning('请先选择要导出的题目')
    return
  }

  const selectedQuestionsData = examData.value.questions.filter((q) =>
    selectedQuestions.value.includes(q.questionNumber),
  )

  // 调试信息：检查题目中的图片
  selectedQuestionsData.forEach((q) => {
    console.log(`题目 ${q.questionNumber} 包含 ${q.images.length} 张图片`)
    q.options.forEach((opt, idx) => {
      if (opt.type === 'image') {
        console.log(`选项 ${String.fromCharCode(65 + idx)} 包含图片`)
      }
    })
  })

  try {
    ElMessage.info('正在生成 DOCX 文件...')

    const title = examData.value.title || '试卷'
    const filename = `${title}_选中题目_${selectedQuestionsData.length}题.docx`

    await DocxExporter.exportAndDownload(selectedQuestionsData, title, filename)

    ElMessage.success(`成功导出 ${selectedQuestionsData.length} 道题目`)
  } catch (error) {
    console.error('导出失败:', error)
    ElMessage.error('导出失败，请重试')
  }
}

// 导出解析后的数据供父组件使用
defineExpose({
  examData: readonly(examData),
  getQuestionByNumber: (questionNumber: string) => {
    return examData.value.questions.find((q) => q.questionNumber === questionNumber)
  },
  getQuestionsByNumbers: (questionNumbers: string[]) => {
    return examData.value.questions.filter((q) => questionNumbers.includes(q.questionNumber))
  },
  exportSelectedQuestions,
  selectedQuestions: readonly(selectedQuestions),
})
</script>

<style scoped>
.upload-demo {
  margin-bottom: 20px;
}

.result {
  margin-top: 20px;
  max-height: 600px;
  overflow-y: auto;
  border: 1px solid #ddd;
  border-radius: 8px;
  padding: 15px;
}

.error {
  color: #f56c6c;
  margin-top: 10px;
  padding: 10px;
  background-color: #fef0f0;
  border: 1px solid #fbc4c4;
  border-radius: 4px;
}

.actions {
  display: flex;
  gap: 10px;
  align-items: center;
}

.question-selector {
  max-height: 400px;
  overflow-y: auto;
}

.question-checkbox {
  border-radius: 4px;
  transition: background-color 0.2s;
}

.question-checkbox:hover {
  background-color: #f5f7fa;
}

:deep(.exam-preview) {
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
}

:deep(.exam-title) {
  color: #303133;
  margin-bottom: 10px;
  text-align: center;
}

:deep(.questions-count) {
  color: #909399;
  margin-bottom: 20px;
  text-align: center;
  font-size: 14px;
}

:deep(.question-item) {
  background-color: #fafafa;
}

:deep(.question-header) {
  color: #409eff;
  font-size: 16px;
  margin-bottom: 10px;
}

:deep(.question-content) {
  line-height: 1.6;
  color: #606266;
}

:deep(.question-images img) {
  border-radius: 4px;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
}

:deep(.option) {
  display: flex;
  align-items: flex-start;
  padding: 5px 0;
}

:deep(.option img) {
  border-radius: 4px;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
}

/* 确保所有图片都能正确显示 */
:deep(img) {
  max-width: 100%;
  height: auto;
  display: block;
  margin: 5px 0;
}

/* 原始HTML中的图片样式 */
:deep(.result img) {
  border: 1px solid #ddd;
  border-radius: 4px;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
  margin: 10px 0;
}

/* 图片加载失败时的样式 */
:deep(.image-error) {
  background-color: #f5f5f5;
  border: 1px dashed #ccc;
  padding: 20px;
  text-align: center;
  color: #999;
  border-radius: 4px;
  margin: 10px 0;
}
</style>
