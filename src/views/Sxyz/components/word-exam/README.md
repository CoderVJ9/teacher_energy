# Word 试卷解析组件

这个组件可以解析 DOCX 格式的试卷文档，提取题目、选项和图片信息。

## 功能特性

- 支持 DOCX 格式文档上传
- 自动识别题号（支持多种格式：1.、第1题、1、等）
- 提取题目内容和图片
- 解析选项（A、B、C、D等）
- 支持选项中的图片
- 提供题目选择和导出功能

## 使用方法

```vue
<template>
  <div>
    <WordExam ref="wordExamRef" />
    <el-button @click="handleExport">导出选中题目</el-button>
  </div>
</template>

<script setup>
import WordExam from './components/word-exam/index.vue'

const wordExamRef = ref()

const handleExport = () => {
  const examData = wordExamRef.value?.examData
  const selectedQuestions = wordExamRef.value?.selectedQuestions

  console.log('试卷数据:', examData)
  console.log('选中题目:', selectedQuestions)
}
</script>
```

## 数据结构

### ExamData

```typescript
interface ExamData {
  title: string // 试卷标题
  questions: Question[] // 题目列表
}
```

### Question

```typescript
interface Question {
  questionNumber: string // 题号
  title: string // 题目标题
  content: string // 题目内容
  options: QuestionOption[] // 选项列表
  images: string[] // 题目中的图片（base64格式）
}
```

### QuestionOption

```typescript
interface QuestionOption {
  type: 'text' | 'image' // 选项类型
  content: string // 文本内容
  imageData?: string // 图片数据（base64格式）
}
```

## 暴露的方法

- `getQuestionByNumber(questionNumber: string)` - 根据题号获取题目
- `getQuestionsByNumbers(questionNumbers: string[])` - 根据题号数组获取多个题目
- `exportSelectedQuestions()` - 导出选中的题目

## 支持的题号格式

- `1.` 题目内容
- `第1题` 题目内容
- `1、` 题目内容
- `1．` 题目内容

## 支持的选项格式

- `A.` 选项内容
- `A、` 选项内容
- `A．` 选项内容

## 注意事项

1. 确保 DOCX 文档格式规范，题号和选项格式正确
2. 图片会被转换为 base64 格式存储
3. 大文件可能需要较长的解析时间
4. 建议文档中的图片不要过大，以免影响性能
