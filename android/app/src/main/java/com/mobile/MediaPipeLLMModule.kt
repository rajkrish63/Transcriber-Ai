package com.mobile

import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.Arguments
import com.google.mediapipe.tasks.genai.llminference.LlmInference
import com.google.mediapipe.tasks.genai.llminference.LlmInference.LlmInferenceOptions
import java.io.File
import android.util.Log
import android.os.Handler
import android.os.Looper
import android.os.HandlerThread
import android.app.ActivityManager
import android.content.Context

class MediaPipeLLMModule(reactContext: ReactApplicationContext) : ReactContextBaseJavaModule(reactContext) {

    private var llmInference: LlmInference? = null
    private val handlerThread = HandlerThread("MediaPipeThread").apply { start() }
    private val handler = Handler(handlerThread.looper)

    override fun getName(): String {
        return "MediaPipeLLM"
    }

    @ReactMethod
    fun initialize(modelPath: String, promise: Promise) {
        Log.d("MediaPipeLLM", "Posting initialization to MediaPipeThread...")
        
        handler.post {
            try {
                Log.d("MediaPipeLLM", "Closing existing instance if any...")
                llmInference?.close()
                llmInference = null
                
                // Allow some time for native cleanup and system settling
                Thread.sleep(1000)

                Log.d("MediaPipeLLM", "Checking if file exists: $modelPath")
                val modelFile = File(modelPath)
                if (!modelFile.exists()) {
                    promise.reject("ERR_MODEL_NOT_FOUND", "Model file not found at $modelPath")
                    return@post
                }

                // Log memory status
                val activityManager = reactApplicationContext.getSystemService(Context.ACTIVITY_SERVICE) as ActivityManager
                val memoryInfo = ActivityManager.MemoryInfo()
                activityManager.getMemoryInfo(memoryInfo)
                Log.d("MediaPipeLLM", "RAM Status - Available: ${memoryInfo.availMem / 1024 / 1024}MB, Threshold: ${memoryInfo.threshold / 1024 / 1024}MB, LowMemory: ${memoryInfo.lowMemory}")

                Log.d("MediaPipeLLM", "Building options (CPU BACKEND)...")
                val options = LlmInferenceOptions.builder()
                    .setModelPath(modelPath)
                    .setMaxTokens(1024)
                    .setTopK(40)
                    .setTemperature(0.7f)
                    .setRandomSeed(0)
                    .build()

                Log.d("MediaPipeLLM", "Creating LlmInference instance...")
                llmInference = LlmInference.createFromOptions(reactApplicationContext, options)
                
                Log.d("MediaPipeLLM", "Initialization successful!")
                promise.resolve(true)
            } catch (e: Exception) {
                Log.e("MediaPipeLLM", "Failed to initialize: ${e.message}", e)
                promise.reject("ERR_INITIALIZATION", e.message)
            } catch (e: OutOfMemoryError) {
                Log.e("MediaPipeLLM", "Out of memory during initialization!")
                promise.reject("ERR_OOM", "Device ran out of memory loading the model.")
            } catch (t: Throwable) {
                Log.e("MediaPipeLLM", "Critical error: ${t.message}", t)
                promise.reject("ERR_CRITICAL", t.message)
            }
        }
    }

    @ReactMethod
    fun generateResponse(prompt: String, promise: Promise) {
        handler.post {
            val inference = llmInference
            if (inference == null) {
                promise.reject("ERR_NOT_INITIALIZED", "MediaPipe LLM not initialized")
                return@post
            }

            try {
                Log.d("MediaPipeLLM", "Generating response (length: ${prompt.length})")
                val result = inference.generateResponse(prompt)
                promise.resolve(result)
            } catch (e: Exception) {
                Log.e("MediaPipeLLM", "Inference failed: ${e.message}", e)
                promise.reject("ERR_INFERENCE", e.message)
            }
        }
    }

    @ReactMethod
    fun release(promise: Promise) {
        handler.post {
            try {
                llmInference?.close()
                llmInference = null
                promise.resolve(true)
            } catch (e: Exception) {
                promise.reject("ERR_RELEASE", e.message)
            }
        }
    }

    override fun onCatalystInstanceDestroy() {
        super.onCatalystInstanceDestroy()
        handler.post {
            llmInference?.close()
            llmInference = null
        }
        handlerThread.quitSafely()
    }
}
