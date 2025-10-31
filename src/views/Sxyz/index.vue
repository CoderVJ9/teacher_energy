<template>
  <div class="sxyz-container">
    <el-tabs v-model="activeTab" type="card">
      <el-tab-pane label="Excel 批改" name="excel">
        <excel-correction></excel-correction>
      </el-tab-pane>

      <el-tab-pane label="Word 试卷解析" name="word">
        <div class="word-exam-section">
          <word-exam ref="wordExamRef"></word-exam>

          <!-- 操作按钮区域 -->
          <div v-if="examData?.questions.length > 0" class="operation-section">
            <el-divider content-position="left">操作区域</el-divider>

            <div class="operation-buttons">
              <el-button type="primary" @click="showExamInfo"> 查看试卷信息 </el-button>
              <el-button type="success" @click="exportByRange"> 按题号范围导出 </el-button>
              <el-button type="warning" @click="exportRandomQuestions"> 随机导出题目 </el-button>
            </div>

            <!-- 按范围导出对话框 -->
            <el-dialog v-model="showRangeDialog" title="按题号范围导出" width="400px">
              <el-form :model="rangeForm" label-width="100px">
                <el-form-item label="起始题号">
                  <el-input-number
                    v-model="rangeForm.start"
                    :min="1"
                    :max="examData?.questions.length"
                  />
                </el-form-item>
                <el-form-item label="结束题号">
                  <el-input-number
                    v-model="rangeForm.end"
                    :min="rangeForm.start"
                    :max="examData?.questions.length"
                  />
                </el-form-item>
              </el-form>
              <template #footer>
                <el-button @click="showRangeDialog = false">取消</el-button>
                <el-button type="primary" @click="confirmRangeExport">确定导出</el-button>
              </template>
            </el-dialog>

            <!-- 随机导出对话框 -->
            <el-dialog v-model="showRandomDialog" title="随机导出题目" width="400px">
              <el-form :model="randomForm" label-width="100px">
                <el-form-item label="题目数量">
                  <el-input-number
                    v-model="randomForm.count"
                    :min="1"
                    :max="examData?.questions.length"
                  />
                </el-form-item>
              </el-form>
              <template #footer>
                <el-button @click="showRandomDialog = false">取消</el-button>
                <el-button type="primary" @click="confirmRandomExport">确定导出</el-button>
              </template>
            </el-dialog>
          </div>
        </div>
      </el-tab-pane>
    </el-tabs>
  </div>
</template>

<script setup lang="ts">
import { ElMessage, ElMessageBox } from 'element-plus'
import ExcelCorrection from './components/excel-correction/index.vue'
import WordExam from './components/word-exam/index.vue'
import { DocxExporter } from './components/word-exam/docx-exporter'

defineOptions({ name: 'SxyzView' })

const activeTab = ref('word')
const wordExamRef = ref()
const showRangeDialog = ref(false)
const showRandomDialog = ref(false)

const rangeForm = ref({
  start: 1,
  end: 1,
})

const randomForm = ref({
  count: 5,
})

// 获取解析后的试卷数据
const examData = computed(() => wordExamRef.value?.examData)

const showExamInfo = () => {
  if (!examData.value) return

  const info = `
试卷标题: ${examData.value.title || '未设置标题'}
题目总数: ${examData.value.questions.length}
题号范围: ${examData.value.questions[0]?.questionNumber} - ${examData.value.questions[examData.value.questions.length - 1]?.questionNumber}

题目类型统计:
- 有选项题目: ${examData.value.questions.filter((q: any) => q.options.length > 0).length}
- 无选项题目: ${examData.value.questions.filter((q: any) => q.options.length === 0).length}
- 包含图片题目: ${examData.value.questions.filter((q: any) => q.images.length > 0).length}
  `

  ElMessageBox.alert(info, '试卷信息', {
    confirmButtonText: '确定',
  })
}

const exportByRange = () => {
  if (!examData.value?.questions.length) return

  rangeForm.value.end = examData.value.questions.length
  showRangeDialog.value = true
}

const exportRandomQuestions = () => {
  if (!examData.value?.questions.length) return

  randomForm.value.count = Math.min(5, examData.value.questions.length)
  showRandomDialog.value = true
}

const confirmRangeExport = async () => {
  const { start, end } = rangeForm.value
  const selectedNumbers = []

  for (let i = start; i <= end; i++) {
    const question = examData.value?.questions.find(
      (q: unknown) => parseInt(q.questionNumber) === i,
    )
    if (question) {
      selectedNumbers.push(question.questionNumber)
    }
  }

  if (selectedNumbers.length === 0) {
    ElMessage.warning('指定范围内没有找到题目')
    return
  }

  const selectedQuestions = wordExamRef.value?.getQuestionsByNumbers(selectedNumbers)

  try {
    ElMessage.info('正在生成 DOCX 文件...')

    const title = examData.value?.title || '试卷'
    const filename = `${title}_题号${start}-${end}_${selectedQuestions.length}题.docx`

    await DocxExporter.exportAndDownload(selectedQuestions, title, filename)

    ElMessage.success(`成功导出题号 ${start}-${end} 共 ${selectedQuestions.length} 道题目`)
    showRangeDialog.value = false
  } catch (error) {
    console.error('导出失败:', error)
    ElMessage.error('导出失败，请重试')
  }
}

const confirmRandomExport = async () => {
  const { count } = randomForm.value
  const allQuestions = examData.value?.questions || []

  // 随机选择题目
  const shuffled = [...allQuestions].sort(() => 0.5 - Math.random())
  const selectedQuestions = shuffled.slice(0, count)

  try {
    ElMessage.info('正在生成 DOCX 文件...')

    const title = examData.value?.title || '试卷'
    const filename = `${title}_随机${count}题.docx`

    await DocxExporter.exportAndDownload(selectedQuestions, title, filename)

    ElMessage.success(`成功随机导出 ${selectedQuestions.length} 道题目`)
    showRandomDialog.value = false
  } catch (error) {
    console.error('导出失败:', error)
    ElMessage.error('导出失败，请重试')
  }
}
</script>

<style scoped>
.sxyz-container {
  padding: 20px;
}

.word-exam-section {
  padding: 20px 0;
}

.operation-section {
  margin-top: 30px;
  padding: 20px;
  background-color: #f8f9fa;
  border-radius: 8px;
}

.operation-buttons {
  display: flex;
  gap: 15px;
  flex-wrap: wrap;
}

:deep(.el-tabs__content) {
  padding-top: 20px;
}
</style>
