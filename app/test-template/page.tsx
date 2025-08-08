"use client"

import { useState } from 'react'

export default function TestTemplatePage() {
  const [result, setResult] = useState<any>(null)
  const [loading, setLoading] = useState(false)

  const testTemplate = async () => {
    setLoading(true)
    try {
      // Test data that should match what the form sends
      const testData = {
        userName: 'John Doe',
        userDepartment: 'IT',
        userRole: 'Developer',
        userEmail: 'john@example.com',
        equipmentName: 'Laptop',
        equipmentSerial: 'SN123456',
        assignmentDate: '2024-01-01',
        equipmentModel: 'ThinkPad X1',
        screenProblem: 'Cracked screen',
        keyboardProblem: 'Missing keys',
        mouseProblem: 'Not working',
        lossProblem: '',
        theftProblem: '',
        motherboardProblem: '',
        otherProblem: '',
        comments: 'Test comment',
        currentDate: new Date().toISOString().split('T')[0]
      }

      console.log('Sending test data:', testData)

      const response = await fetch('/api/templates/process', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          templateName: 'template.docx',
          data: testData,
          outputFormat: 'pdf'
        }),
      })

      const responseData = await response.json()
      console.log('Response:', responseData)
      setResult(responseData)
    } catch (error) {
      console.error('Error testing template:', error)
      setResult({ error: error instanceof Error ? error.message : 'Unknown error' })
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="p-8">
      <h1 className="text-2xl font-bold mb-4">Template Test Page</h1>
      
      <button 
        onClick={testTemplate}
        disabled={loading}
        className="px-4 py-2 bg-blue-500 text-white rounded disabled:opacity-50 mb-4"
      >
        {loading ? 'Testing...' : 'Test Template Processing'}
      </button>

      {result && (
        <div className="space-y-4">
          <h2 className="text-xl font-semibold">Test Results:</h2>
          
          {result.debug && (
            <>
              <div className="bg-gray-100 p-4 rounded">
                <h3 className="font-semibold mb-2">Template Variables Found:</h3>
                <pre className="text-sm overflow-auto">
                  {JSON.stringify(result.debug.templateVariables, null, 2)}
                </pre>
              </div>

              <div className="bg-gray-100 p-4 rounded">
                <h3 className="font-semibold mb-2">Data Keys Sent:</h3>
                <pre className="text-sm overflow-auto">
                  {JSON.stringify(result.debug.dataKeys, null, 2)}
                </pre>
              </div>

              <div className="bg-gray-100 p-4 rounded">
                <h3 className="font-semibold mb-2">Missing Variables:</h3>
                <pre className="text-sm overflow-auto">
                  {JSON.stringify(result.debug.missingVariables, null, 2)}
                </pre>
              </div>

              <div className="bg-gray-100 p-4 rounded">
                <h3 className="font-semibold mb-2">Extra Variables:</h3>
                <pre className="text-sm overflow-auto">
                  {JSON.stringify(result.debug.extraVariables, null, 2)}
                </pre>
              </div>
            </>
          )}

          <div className="bg-gray-100 p-4 rounded">
            <h3 className="font-semibold mb-2">Full Response:</h3>
            <pre className="text-sm overflow-auto max-h-96">
              {JSON.stringify(result, null, 2)}
            </pre>
          </div>
        </div>
      )}
    </div>
  )
}
